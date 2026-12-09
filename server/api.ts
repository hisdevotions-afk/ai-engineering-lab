// API local do modo aberto. Handler HTTP puro (testável sem rede), servido por main.ts e pelo Vite em dev.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { CONCEPTS } from '@/content';
import type { Concept } from '@/engine/types';
import { assertSafeBaseUrl, LlmError } from '@/llm/adapter';
import { generateTopic, type GenerateCode } from '@/open/pipeline';
import { buildBackup, parseBackup, PROGRESS_KEY } from '@/store/backup';
import {
  CLI_PROVIDERS,
  type CliStatus,
  isCliProvider,
  isServerProvider,
  type CliProvider,
  type ServerConfig,
} from '@/open/providers';
import { detectCli, validCliModel } from './cli';
import { isReady, makeComplete } from './llm';
import { createStore } from './store';

export interface ApiOptions {
  dataDir: string;
  fetchImpl?: typeof fetch;
  core?: Concept[];
  now?: () => number;
}

const BODY_LIMIT = 64 * 1024;
const PROGRESS_LIMIT = 5_000_000;
const GENERATE_TIMEOUT_MS = 180_000;
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);
const STATUS: Record<GenerateCode | 'not_configured' | 'busy', number> = {
  invalid_topic: 400,
  out_of_scope: 422,
  not_configured: 409,
  busy: 409,
  llm_error: 502,
  invalid_output: 502,
};

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function readBody(req: IncomingMessage, limit = BODY_LIMIT): Promise<unknown> {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? ''))
    throw new HttpError(415, 'Use content-type: application/json.');
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new HttpError(413, 'Corpo grande demais.');
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new HttpError(400, 'JSON inválido.');
  }
}

/** Só o próprio navegador do aluno, na própria máquina: barra DNS rebinding e requisições de outros sites. */
function assertLocalOrigin(req: IncomingMessage) {
  const host = req.headers.host ?? '';
  let hostname: string;
  try {
    hostname = new URL(`http://${host}`).hostname;
  } catch {
    throw new HttpError(403, 'Host inválido.');
  }
  if (!LOCAL_HOSTNAMES.has(hostname) && !LOCAL_HOSTNAMES.has(`[${hostname}]`))
    throw new HttpError(403, 'Esta API só atende em localhost.');
  const origin = req.headers.origin;
  if (origin !== undefined) {
    let o: URL;
    try {
      o = new URL(origin);
    } catch {
      throw new HttpError(403, 'Origin inválida.');
    }
    if (o.host !== host) throw new HttpError(403, 'Requisição de outra origem recusada.');
  }
}

const publicConfig = (c: ServerConfig, ready = isReady(c)) => ({
  configured: ready,
  provider: c.provider,
  model: c.model,
  baseUrl: c.baseUrl,
  keySet: c.apiKey.trim().length > 0,
});

function parseConfig(body: unknown, current: ServerConfig): ServerConfig {
  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const provider = b.provider;
  if (!isServerProvider(provider)) throw new HttpError(400, 'Provedor desconhecido.');
  const text = (v: unknown, max: number, name: string) => {
    if (typeof v !== 'string' || v.length > max) throw new HttpError(400, `${name} inválido.`);
    return v.trim();
  };
  const model = text(b.model ?? '', 120, 'model');
  if (isCliProvider(provider)) {
    // CLI de assinatura: o login é do próprio CLI; aqui não há URL nem chave
    if (!validCliModel(model)) throw new HttpError(400, 'Nome de modelo inválido.');
    return { provider, baseUrl: '', model, apiKey: '' };
  }
  const baseUrl = text(b.baseUrl ?? '', 300, 'baseUrl');
  // apiKey ausente mantém a atual (a tela nunca recebe a chave de volta); string vazia apaga
  const apiKey = b.apiKey === undefined ? current.apiKey : text(b.apiKey, 500, 'apiKey');
  if (provider !== 'none' && baseUrl) {
    try {
      assertSafeBaseUrl(baseUrl.replace(/\/+$/, ''), apiKey.length > 0);
    } catch (e) {
      throw new HttpError(400, (e as LlmError).message);
    }
  }
  return { provider, baseUrl, model, apiKey };
}

export function createApi(opts: ApiOptions) {
  const store = createStore(opts.dataDir);
  const cliCache = new Map<CliProvider, { at: number; v: CliStatus }>();
  const cli = async (k: CliProvider) => {
    const hit = cliCache.get(k);
    if (hit && Date.now() - hit.at < 30_000) return hit.v;
    const v = await detectCli(k);
    cliCache.set(k, { at: Date.now(), v });
    return v;
  };
  const core = opts.core ?? CONCEPTS;
  let generating = false;

  return async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      assertLocalOrigin(req);
      const url = new URL(req.url ?? '/', 'http://localhost');
      const route = `${req.method} ${url.pathname}`;
      if (route === 'GET /api/status') {
        if (url.searchParams.get('refresh') === '1') cliCache.clear();
        const [config, concepts, claude, codex] = await Promise.all([
          store.getConfig(),
          store.getConcepts(),
          cli('claude-cli'),
          cli('codex-cli'),
        ]);
        const ready =
          config.provider === 'codex-cli'
            ? codex.account === 'chatgpt'
            : config.provider === 'claude-cli'
              ? claude.installed
              : isReady(config);
        return send(res, 200, {
          llm: publicConfig(config, ready),
          open: { count: concepts.length },
          cli: { claude, codex },
        });
      }
      if (route === 'PUT /api/config') {
        const next = parseConfig(await readBody(req), await store.getConfig());
        await store.setConfig(next);
        cliCache.clear();
        const ready =
          next.provider === 'codex-cli'
            ? (await cli('codex-cli')).account === 'chatgpt'
            : next.provider === 'claude-cli'
              ? (await cli('claude-cli')).installed
              : isReady(next);
        return send(res, 200, { llm: publicConfig(next, ready) });
      }
      if (route === 'POST /api/complete') {
        // chamada simples de texto para motores que só rodam aqui (CLIs de assinatura)
        const raw = await readBody(req);
        if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
          throw new HttpError(400, 'Corpo inválido.');
        const b = raw as { prompt?: unknown; system?: unknown; provider?: unknown };
        const config = await store.getConfig();
        if (!isCliProvider(config.provider))
          return send(res, 409, {
            ok: false,
            code: 'not_configured',
            message: 'Escolha o Claude Code ou o Codex como motor para usar esta rota.',
          });
        if (b.provider !== config.provider)
          return send(res, 409, {
            ok: false,
            code: 'not_configured',
            message: 'O motor do servidor mudou. Selecione novamente em Configurações.',
          });
        if (typeof b.prompt !== 'string' || !b.prompt.trim() || b.prompt.length > 32_000)
          throw new HttpError(400, 'prompt inválido.');
        if (b.system !== undefined && (typeof b.system !== 'string' || b.system.length > 8_000))
          throw new HttpError(400, 'system inválido.');
        try {
          const text = await makeComplete(config, { timeoutMs: 80_000 })({
            system: (b.system as string | undefined) || 'Responda de forma direta e objetiva.',
            prompt: b.prompt,
            maxTokens: 600,
          });
          return send(res, 200, { ok: true, text });
        } catch (e) {
          return send(res, 502, { ok: false, code: 'llm_error', message: (e as Error).message });
        }
      }
      if (route === 'GET /api/progress')
        return send(res, 200, { backup: await store.getProgress() });
      if (route === 'PUT /api/progress') {
        let data: Record<string, string>;
        try {
          data = parseBackup(JSON.stringify(await readBody(req, PROGRESS_LIMIT)));
        } catch (e) {
          if (e instanceof HttpError) throw e;
          throw new HttpError(400, (e as Error).message);
        }
        // sem o progresso do aluno não há o que guardar: nunca troca uma cópia boa por uma vazia
        if (!data[PROGRESS_KEY]) throw new HttpError(400, 'Backup sem progresso.');
        await store.setProgress(buildBackup(data, new Date(opts.now?.() ?? Date.now())));
        return send(res, 200, { ok: true });
      }
      if (route === 'GET /api/open/concepts')
        return send(res, 200, { concepts: await store.getConcepts() });
      if (route === 'POST /api/open/generate') {
        const body = (await readBody(req)) as { topic?: unknown };
        const config = await store.getConfig();
        if (!isReady(config))
          return send(res, STATUS.not_configured, {
            ok: false,
            code: 'not_configured',
            message:
              'Configure um provedor de LLM em Configurações para gerar trilhas sobre temas livres.',
          });
        if (generating)
          return send(res, STATUS.busy, {
            ok: false,
            code: 'busy',
            message: 'Já há uma trilha sendo gerada.',
          });
        generating = true;
        try {
          const ask = makeComplete(config, {
            timeoutMs: GENERATE_TIMEOUT_MS,
            fetchImpl: opts.fetchImpl,
          });
          const result = await generateTopic(typeof body.topic === 'string' ? body.topic : '', {
            complete: ask,
            core,
            previous: await store.getConcepts(),
            model:
              config.model ||
              CLI_PROVIDERS[config.provider as CliProvider]?.label.split(' (')[0] ||
              config.provider,
            now: opts.now,
          });
          if (!result.ok) return send(res, STATUS[result.code], result);
          await store.addConcepts(result.concepts);
          return send(res, 200, result);
        } finally {
          generating = false;
        }
      }
      send(res, 404, { ok: false, message: 'Rota não encontrada.' });
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { ok: false, message: e.message });
      send(res, 500, { ok: false, message: 'Erro interno do servidor.' });
    }
  };
}

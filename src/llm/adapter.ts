import type { LlmJudge } from '@/engine/evaluate';

export type Provider =
  'none' | 'ollama' | 'lmstudio' | 'custom' | 'openrouter' | 'openai' | 'anthropic';

export interface LlmConfig {
  provider: Provider;
  baseUrl: string;
  model: string;
  /** Fica no localStorage e, no modo aberto, também no servidor local. Nunca vai para o repositório nem para telemetria. */
  apiKey: string;
}

export const PRESETS: Record<
  Provider,
  { label: string; baseUrl: string; model: string; needsKey: boolean }
> = {
  // ordem = ordem na tela: sem LLM e modelos abertos primeiro; provedores fechados por último
  none: { label: 'Sem modelo (rubrica fixa)', baseUrl: '', model: '', needsKey: false },
  ollama: {
    label: 'Ollama (local, modelos abertos)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.1',
    needsKey: false,
  },
  lmstudio: {
    label: 'LM Studio (local, modelos abertos)',
    baseUrl: 'http://localhost:1234/v1',
    model: 'local-model',
    needsKey: false,
  },
  custom: {
    // qualquer servidor OpenAI-compatível: vLLM, llama.cpp, Groq, Together, Mistral, DeepSeek…
    label: 'Outro endpoint OpenAI-compatível (você informa)',
    baseUrl: 'https://',
    model: '',
    needsKey: false,
  },
  openrouter: {
    label: 'OpenRouter (vários modelos, abertos e fechados)',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.1-8b-instruct',
    needsKey: true,
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    needsKey: true,
  },
  anthropic: {
    label: 'Anthropic',
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-haiku-5-5',
    needsKey: true,
  },
};

export const defaultConfig = (provider: Provider = 'none'): LlmConfig => ({
  provider,
  baseUrl: PRESETS[provider].baseUrl,
  model: PRESETS[provider].model,
  apiKey: '',
});

/** O LLM só é usado se estiver configurado; sem isso, tudo cai na rubrica. */
export function isConfigured(c: LlmConfig | undefined): c is LlmConfig {
  if (!c || c.provider === 'none' || !c.model.trim() || !c.baseUrl.trim()) return false;
  return !PRESETS[c.provider].needsKey || c.apiKey.trim().length > 0;
}

type Fetch = typeof fetch;
const trimSlash = (s: string) => s.replace(/\/+$/, '');

export class LlmError extends Error {}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** A chave só viaja por https (ou para um modelo na própria máquina). */
export function assertSafeBaseUrl(baseUrl: string, hasKey: boolean): void {
  let u: URL;
  try {
    u = new URL(baseUrl);
  } catch {
    throw new LlmError('URL base inválida.');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:')
    throw new LlmError('A URL base precisa começar com https:// (ou http://localhost).');
  if (u.protocol === 'http:' && hasKey && !LOCAL_HOSTS.has(u.hostname))
    throw new LlmError(
      'Recusei enviar a chave por http:// para um servidor remoto. Use https:// (http só vale para localhost).',
    );
}

/** Tira a chave de qualquer texto que vá para a tela (erros de provedores às vezes a ecoam). */
export const redactKey = (text: string, key: string): string =>
  key.trim().length >= 4 ? text.split(key.trim()).join('***') : text;

async function readError(res: Response, key: string): Promise<string> {
  let msg = res.statusText;
  try {
    const j = (await res.json()) as { error?: { message?: string } | string };
    const e = j.error;
    msg = typeof e === 'string' ? e : (e?.message ?? res.statusText);
  } catch {
    /* corpo sem JSON: fica o statusText */
  }
  return redactKey(msg, key).slice(0, 300);
}

/** Sinal que aborta sozinho: um provedor travado não pode travar a tela. */
export function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal)
    return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

export const JUDGE_TIMEOUT_MS = 20_000;

export async function complete(
  config: LlmConfig,
  prompt: string,
  opts: { signal?: AbortSignal; fetchImpl?: Fetch; system?: string; maxTokens?: number } = {},
): Promise<string> {
  if (config.provider === 'none') throw new LlmError('Nenhum LLM configurado.');
  const f = opts.fetchImpl ?? fetch;
  const base = trimSlash(config.baseUrl);
  const key = config.apiKey;
  assertSafeBaseUrl(base, key.trim().length > 0);
  const fail = (e: unknown): never => {
    if (e instanceof LlmError) throw new LlmError(redactKey(e.message, key));
    throw new LlmError(redactKey(`Falha de rede: ${(e as Error)?.message ?? 'desconhecida'}`, key));
  };
  try {
    if (config.provider === 'anthropic') {
      const res = await f(`${base}/v1/messages`, {
        method: 'POST',
        signal: opts.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: opts.maxTokens ?? 600,
          ...(opts.system ? { system: opts.system } : {}),
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) throw new LlmError(`Anthropic ${res.status}: ${await readError(res, key)}`);
      const j = (await res.json()) as { content?: { type: string; text?: string }[] };
      const text = j.content
        ?.filter((b) => b.type === 'text')
        .map((b) => b.text ?? '')
        .join('');
      if (!text) throw new LlmError('Resposta vazia do provedor.');
      return text;
    }
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (key.trim()) headers.authorization = `Bearer ${key}`;
    const res = await f(`${base}/chat/completions`, {
      method: 'POST',
      signal: opts.signal,
      headers,
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
        messages: [
          ...(opts.system ? [{ role: 'system', content: opts.system }] : []),
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok)
      throw new LlmError(
        `${PRESETS[config.provider].label} ${res.status}: ${await readError(res, key)}`,
      );
    const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = j.choices?.[0]?.message?.content;
    if (!text) throw new LlmError('Resposta vazia do provedor.');
    return text;
  } catch (e) {
    return fail(e);
  }
}

/** Catálogo de modelos de um servidor OpenAI-compatível (Ollama, LM Studio…). Falha vira lista vazia. */
export async function listModels(
  config: LlmConfig,
  opts: { fetchImpl?: Fetch; signal?: AbortSignal } = {},
): Promise<string[]> {
  if (config.provider === 'none' || config.provider === 'anthropic' || !config.baseUrl.trim())
    return [];
  try {
    const base = trimSlash(config.baseUrl);
    assertSafeBaseUrl(base, config.apiKey.trim().length > 0);
    const res = await (opts.fetchImpl ?? fetch)(`${base}/models`, {
      signal: opts.signal ?? timeoutSignal(3_000),
      headers: config.apiKey.trim() ? { authorization: `Bearer ${config.apiKey}` } : {},
    });
    if (!res.ok) return [];
    const j = (await res.json()) as { data?: { id?: unknown }[] };
    return (j.data ?? [])
      .map((m) => m.id)
      .filter((x): x is string => typeof x === 'string')
      .slice(0, 60);
  } catch {
    return [];
  }
}

/** Juiz para o motor: undefined quando não há LLM configurado. */
export function makeJudge(config: LlmConfig | undefined, fetchImpl?: Fetch): LlmJudge | undefined {
  if (!isConfigured(config)) return undefined;
  return (prompt) =>
    complete(config, prompt, { fetchImpl, signal: timeoutSignal(JUDGE_TIMEOUT_MS) });
}

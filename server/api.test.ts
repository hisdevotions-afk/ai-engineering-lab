import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validBundle } from '@/open/fixtures';
import { AUDIT_SYSTEM, GENERATE_SYSTEM, SCOPE_SYSTEM } from '@/open/prompts';
import { createApi } from './api';
import { installFakeClis } from './fake-cli';

const KEY = 'sk-segredo-1234567890';
let dir: string;
let server: Server;
let base: string;
let port: number;

const reply = (content: string) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });

/** Provedor falso compatível com OpenAI; `role` é deduzido do prompt de sistema. */
function fakeProvider(
  over: Partial<Record<'scope' | 'gen' | 'audit', () => Response | Promise<Response>>> = {},
) {
  const calls: string[] = [];
  const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      messages: { role: string; content: string }[];
    };
    const system = body.messages.find((m) => m.role === 'system')?.content;
    const role =
      system === SCOPE_SYSTEM
        ? 'scope'
        : system === GENERATE_SYSTEM
          ? 'gen'
          : system === AUDIT_SYSTEM
            ? 'audit'
            : 'x';
    calls.push(role);
    if (role === 'x') return new Response('{}', { status: 500 });
    const custom = over[role];
    if (custom) return custom();
    if (role === 'scope')
      return reply(JSON.stringify({ inScope: true, topic: 'MCP', reason: 'ok' }));
    if (role === 'gen') return reply(JSON.stringify(validBundle()));
    return reply(JSON.stringify({ notes: [] }));
  }) as typeof fetch;
  return { fetchImpl, calls };
}

async function boot(fetchImpl?: typeof fetch) {
  server = createServer(createApi({ dataDir: dir, fetchImpl, now: () => 1 }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  base = `http://127.0.0.1:${port}`;
}

const json = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/** Requisição crua, para forjar Host e Origin (o fetch não deixa). */
const raw = (path: string, headers: Record<string, string>, method = 'GET') =>
  new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, text }));
    });
    req.on('error', reject);
    req.end();
  });

const configure = (extra: Record<string, unknown> = {}) =>
  json('PUT', '/api/config', {
    provider: 'custom',
    baseUrl: 'http://localhost:9/v1',
    model: 'm',
    apiKey: KEY,
    ...extra,
  });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ael-api-'));
});
afterEach(async () => {
  await new Promise((r) => server?.close(r));
  await rm(dir, { recursive: true, force: true });
});

describe('espelho do progresso', () => {
  it('guarda a cópia, devolve sem a chave e nunca troca por uma sem progresso', async () => {
    await boot();
    expect(await (await json('GET', '/api/progress')).json()).toEqual({ backup: null });
    const backup = (data: Record<string, string>) => ({
      app: 'ai-engineering-lab',
      version: 1,
      exportedAt: 'x',
      data,
    });
    const put = await json(
      'PUT',
      '/api/progress',
      backup({ 'ael-learner': '{"goal":"rag"}', 'ael-settings': KEY }),
    );
    expect(put.status).toBe(200);
    expect((await json('PUT', '/api/progress', backup({ 'ael-x': '1' }))).status).toBe(400);
    const got = (await (await json('GET', '/api/progress')).json()) as {
      backup: { data: Record<string, string> };
    };
    expect(got.backup.data).toEqual({ 'ael-learner': '{"goal":"rag"}' });
    expect((await stat(join(dir, 'progress.json'))).mode & 0o777).toBe(0o600);
  });
});

describe('segurança', () => {
  it('recusa Host que não é local (DNS rebinding)', async () => {
    await boot();
    const r = await raw('/api/status', { host: 'evil.example.com' });
    expect(r.status).toBe(403);
  });
  it('recusa requisição vinda de outro site (Origin diferente do Host)', async () => {
    await boot();
    expect((await raw('/api/status', { origin: 'http://evil.example.com' })).status).toBe(403);
    expect((await raw('/api/status', { origin: `http://127.0.0.1:${port}` })).status).toBe(200);
  });
  it('exige JSON, limita o corpo e valida o JSON', async () => {
    await boot();
    const noType = await fetch(`${base}/api/config`, { method: 'PUT', body: '{}' });
    expect(noType.status).toBe(415);
    expect(
      (await json('PUT', '/api/config', { provider: 'custom', baseUrl: 'x'.repeat(70_000) }))
        .status,
    ).toBe(413);
    const bad = await fetch(`${base}/api/config`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: '{',
    });
    expect(bad.status).toBe(400);
  });
  it('rota desconhecida dá 404', async () => {
    await boot();
    expect((await json('GET', '/api/nada')).status).toBe(404);
  });
});

describe('configuração', () => {
  it('guarda a chave com permissão 0600 e nunca a devolve', async () => {
    await boot();
    const put = await configure();
    const putText = await put.text();
    expect(put.status).toBe(200);
    expect(putText).not.toContain(KEY);
    const status = await (await json('GET', '/api/status')).text();
    expect(status).not.toContain(KEY);
    expect(JSON.parse(status).llm).toMatchObject({ configured: true, keySet: true, model: 'm' });
    expect((await stat(join(dir, 'config.json'))).mode & 0o777).toBe(0o600);
  });
  it('apiKey ausente mantém a chave; string vazia apaga', async () => {
    await boot();
    await configure();
    await json('PUT', '/api/config', {
      provider: 'custom',
      baseUrl: 'http://localhost:9/v1',
      model: 'm2',
    });
    expect((await (await json('GET', '/api/status')).json()).llm).toMatchObject({
      keySet: true,
      model: 'm2',
    });
    await configure({ apiKey: '' });
    expect((await (await json('GET', '/api/status')).json()).llm.keySet).toBe(false);
  });
  it('recusa provedor desconhecido e chave por http remoto', async () => {
    await boot();
    expect((await configure({ provider: 'inventado' })).status).toBe(400);
    expect((await configure({ baseUrl: 'http://api.exemplo.com/v1' })).status).toBe(400);
  });
});

describe('POST /api/open/generate', () => {
  it('sem provedor configurado: not_configured, sem chamar nada', async () => {
    const p = fakeProvider();
    await boot(p.fetchImpl);
    const r = await json('POST', '/api/open/generate', { topic: 'MCP' });
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ ok: false, code: 'not_configured' });
    expect(p.calls).toHaveLength(0);
  });
  it('gera, persiste e lista; a chave não vaza e o número de conceitos sobe', async () => {
    const p = fakeProvider();
    await boot(p.fetchImpl);
    await configure();
    const r = await json('POST', '/api/open/generate', { topic: 'MCP' });
    const text = await r.text();
    expect(r.status).toBe(200);
    expect(text).not.toContain(KEY);
    const out = JSON.parse(text);
    expect(out).toMatchObject({ ok: true, goal: 'ia-tema-meta', topic: 'MCP' });
    expect(out.concepts).toHaveLength(2);
    const list = await (await json('GET', '/api/open/concepts')).json();
    expect(list.concepts.map((c: { id: string }) => c.id)).toEqual([
      'ia-base-do-tema',
      'ia-tema-meta',
    ]);
    expect((await (await json('GET', '/api/status')).json()).open.count).toBe(2);
    expect(p.calls).toEqual(['scope', 'gen', 'audit']);
  });
  it('fora do escopo: 422 e nada é salvo', async () => {
    const p = fakeProvider({
      scope: () =>
        reply(
          JSON.stringify({
            inScope: false,
            topic: 'bolo',
            reason: 'Receitas estão fora do escopo.',
          }),
        ),
    });
    await boot(p.fetchImpl);
    await configure();
    const r = await json('POST', '/api/open/generate', { topic: 'receita de bolo' });
    expect(r.status).toBe(422);
    expect((await json('GET', '/api/open/concepts').then((x) => x.json())).concepts).toHaveLength(
      0,
    );
  });
  it('tema inválido: 400', async () => {
    await boot(fakeProvider().fetchImpl);
    await configure();
    expect((await json('POST', '/api/open/generate', { topic: 'a' })).status).toBe(400);
    expect((await json('POST', '/api/open/generate', {})).status).toBe(400);
  });
  it('erro do provedor que ecoa a chave sai redigido', async () => {
    const p = fakeProvider({
      scope: () =>
        new Response(JSON.stringify({ error: { message: `chave ${KEY} inválida` } }), {
          status: 401,
        }),
    });
    await boot(p.fetchImpl);
    await configure();
    const r = await json('POST', '/api/open/generate', { topic: 'MCP' });
    const text = await r.text();
    expect(r.status).toBe(502);
    expect(text).not.toContain(KEY);
    expect(text).toContain('***');
  });
  it('uma geração por vez: a segunda recebe busy', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const p = fakeProvider({
      scope: async () => {
        await gate;
        return reply(JSON.stringify({ inScope: true, topic: 'MCP', reason: 'ok' }));
      },
    });
    await boot(p.fetchImpl);
    await configure();
    const first = json('POST', '/api/open/generate', { topic: 'MCP' });
    await new Promise((r) => setTimeout(r, 50));
    const second = await json('POST', '/api/open/generate', { topic: 'MCP de novo' });
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ code: 'busy' });
    release();
    expect((await first).status).toBe(200);
  });
  it('gerar de novo o mesmo tema substitui, não duplica', async () => {
    await boot(fakeProvider().fetchImpl);
    await configure();
    await json('POST', '/api/open/generate', { topic: 'MCP' });
    await json('POST', '/api/open/generate', { topic: 'MCP' });
    expect((await (await json('GET', '/api/status')).json()).open.count).toBe(2);
  });
});

describe('provedores de assinatura (CLI)', () => {
  let bins: string;
  beforeEach(async () => {
    bins = join(dir, 'bin');
    const { claude, codex } = installFakeClis(bins);
    process.env.AEL_CLAUDE_BIN = claude;
    process.env.AEL_CODEX_BIN = codex;
  });
  afterEach(() => {
    delete process.env.AEL_CLAUDE_BIN;
    delete process.env.AEL_CODEX_BIN;
  });
  const use = (provider: string, extra: Record<string, unknown> = {}) =>
    json('PUT', '/api/config', { provider, ...extra });

  it('salva sem URL nem chave e o status mostra os CLIs instalados', async () => {
    await boot();
    const r = await use('claude-cli', { model: 'sonnet', baseUrl: 'http://evil', apiKey: KEY });
    expect(r.status).toBe(200);
    const st = await (await json('GET', '/api/status')).json();
    expect(st.llm).toMatchObject({
      provider: 'claude-cli',
      model: 'sonnet',
      configured: true,
      keySet: false,
      baseUrl: '',
    });
    expect(st.cli.claude.installed).toBe(true);
    expect(st.cli.codex).toMatchObject({ installed: true, account: 'chatgpt' });
    expect(JSON.stringify(st)).not.toContain(KEY);
  });
  it('recusa modelo com cara de flag', async () => {
    await boot();
    expect((await use('claude-cli', { model: '--dangerously-skip-permissions' })).status).toBe(400);
  });
  it('CLI não instalado: o status marca como não configurado', async () => {
    process.env.AEL_CLAUDE_BIN = '/nao/existe/claude';
    await boot();
    await use('claude-cli');
    const st = await (await json('GET', '/api/status')).json();
    expect(st.cli.claude.installed).toBe(false);
    expect(st.llm.configured).toBe(false);
  });
  it.each(['claude-cli', 'codex-cli'])(
    'gera a trilha completa por %s, sem provedor de API',
    async (provider) => {
      const p = fakeProvider();
      await boot(p.fetchImpl);
      await use(provider);
      const r = await json('POST', '/api/open/generate', { topic: 'MCP' });
      const out = await r.json();
      expect(r.status).toBe(200);
      expect(out).toMatchObject({ ok: true, goal: 'ia-tema-meta' });
      expect(out.concepts[0].origin.model).toMatch(/Claude Code|Codex/);
      expect(p.calls).toEqual([]); // nenhuma chamada HTTP de API: tudo passou pelo CLI
    },
  );
  it('erro do CLI vira llm_error legível', async () => {
    await boot();
    await use('claude-cli');
    process.env.FAKE_MODE = 'fail';
    const r = await json('POST', '/api/open/generate', { topic: 'MCP' });
    delete process.env.FAKE_MODE;
    expect(r.status).toBe(502);
    expect(await r.json()).toMatchObject({
      code: 'llm_error',
      message: expect.stringMatching(/login expirado/),
    });
  });
});

describe('POST /api/complete', () => {
  beforeEach(async () => {
    const { claude, codex } = installFakeClis(join(dir, 'bin2'));
    process.env.AEL_CLAUDE_BIN = claude;
    process.env.AEL_CODEX_BIN = codex;
  });
  afterEach(() => {
    delete process.env.AEL_CLAUDE_BIN;
    delete process.env.AEL_CODEX_BIN;
    delete process.env.FAKE_ECHO;
  });
  it('só funciona com motor de assinatura (API é chamada direto do navegador)', async () => {
    await boot();
    await configure();
    const r = await json('POST', '/api/complete', { prompt: 'oi' });
    expect(r.status).toBe(409);
  });
  it('responde pelo CLI e valida a entrada', async () => {
    await boot();
    await json('PUT', '/api/config', { provider: 'claude-cli', model: 'sonnet' });
    process.env.FAKE_ECHO = '1';
    const ok = await json('POST', '/api/complete', {
      provider: 'claude-cli',
      prompt: 'PERGUNTA',
      system: 'SIS',
    });
    expect(ok.status).toBe(200);
    const echoed = JSON.parse((await ok.json()).text);
    expect(echoed.stdin).toBe('PERGUNTA');
    expect(echoed.args[echoed.args.indexOf('--system-prompt') + 1]).toBe('SIS');
    expect(
      (await json('POST', '/api/complete', { provider: 'claude-cli', prompt: '' })).status,
    ).toBe(400);
    expect(
      (await json('POST', '/api/complete', { provider: 'claude-cli', prompt: 'x'.repeat(33_000) }))
        .status,
    ).toBe(400);
    expect(
      (await json('POST', '/api/complete', { provider: 'claude-cli', prompt: 'x', system: 5 }))
        .status,
    ).toBe(400);
  });
  it('recusa um motor diferente da seleção que o navegador enviou', async () => {
    await boot();
    await json('PUT', '/api/config', { provider: 'claude-cli' });
    const r = await json('POST', '/api/complete', { provider: 'codex-cli', prompt: 'oi' });
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ code: 'not_configured' });
  });
  it('recusa Origin de outro site', async () => {
    await boot();
    await json('PUT', '/api/config', { provider: 'claude-cli' });
    const r = await json(
      'POST',
      '/api/complete',
      { prompt: 'oi' },
      { origin: 'http://evil.example.com' },
    );
    expect(r.status).toBe(403);
  });
});

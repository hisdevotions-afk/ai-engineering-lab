import { describe, expect, it } from 'vitest';
import { defaultConfig } from '@/llm/adapter';
import { fetchStatus, requestGenerate, saveServerConfig } from './client';

const resp = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
const down = (async () => Promise.reject(new Error('refused'))) as typeof fetch;

describe('cliente da API local', () => {
  it('status: lê o servidor; sem servidor ou formato errado vira undefined', async () => {
    const ok = {
      llm: { configured: true, provider: 'custom', model: 'm', baseUrl: 'u', keySet: true },
      open: { count: 2 },
      cli: { claude: { installed: true }, codex: { installed: false } },
    };
    expect((await fetchStatus(resp(200, ok)))?.open.count).toBe(2);
    expect(await fetchStatus(down)).toBeUndefined();
    expect(await fetchStatus(resp(404, {}))).toBeUndefined();
    expect(await fetchStatus(resp(200, { html: true }))).toBeUndefined();
  });
  it('generate: sucesso, erro com código do servidor e servidor fora do ar', async () => {
    expect(
      await requestGenerate(
        'MCP',
        resp(200, { ok: true, topic: 'MCP', goal: 'ia-x', concepts: [] }),
      ),
    ).toMatchObject({ ok: true, goal: 'ia-x' });
    expect(
      await requestGenerate(
        'bolo',
        resp(422, { ok: false, code: 'out_of_scope', message: 'Fora do escopo.' }),
      ),
    ).toEqual({ ok: false, code: 'out_of_scope', message: 'Fora do escopo.' });
    expect(await requestGenerate('x', resp(500, 'não é json'))).toMatchObject({ ok: false });
    expect(await requestGenerate('x', down)).toMatchObject({ ok: false, code: 'unreachable' });
  });
  it('config: envia o corpo e devolve a mensagem de erro do servidor', async () => {
    let sent = '';
    const spy = (async (_u: unknown, init?: RequestInit) => {
      sent = String(init?.body);
      return new Response('{}', { status: 200 });
    }) as typeof fetch;
    expect(await saveServerConfig({ ...defaultConfig('custom'), apiKey: 'k' }, spy)).toEqual({
      ok: true,
    });
    expect(JSON.parse(sent).apiKey).toBe('k');
    expect(
      await saveServerConfig(defaultConfig(), resp(400, { message: 'URL base inválida.' })),
    ).toEqual({ ok: false, message: 'URL base inválida.' });
    expect(await saveServerConfig(defaultConfig(), down)).toMatchObject({ ok: false });
  });
});

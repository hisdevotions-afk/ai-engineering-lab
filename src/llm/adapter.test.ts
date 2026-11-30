import { describe, expect, it } from 'vitest';
import { complete, defaultConfig, isConfigured, makeJudge, LlmError } from './adapter';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('llm adapter', () => {
  it('sem chave (provedor que exige) → não configurado e sem juiz', () => {
    expect(isConfigured(defaultConfig('openai'))).toBe(false);
    expect(makeJudge(defaultConfig('openai'))).toBeUndefined();
  });
  it('Ollama não exige chave', () => {
    expect(isConfigured(defaultConfig('ollama'))).toBe(true);
  });
  it('OpenAI-compatível: URL, cabeçalho e corpo', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const f = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return json({ choices: [{ message: { content: 'oi' } }] });
    }) as unknown as typeof fetch;
    const out = await complete({ ...defaultConfig('openrouter'), apiKey: 'k' }, 'pergunta', {
      fetchImpl: f,
    });
    expect(out).toBe('oi');
    expect(seen!.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect((seen!.init.headers as Record<string, string>).authorization).toBe('Bearer k');
    expect(JSON.parse(seen!.init.body as string).messages[0]).toEqual({
      role: 'user',
      content: 'pergunta',
    });
  });
  it('Anthropic: usa x-api-key e lê content[].text', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const f = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return json({ content: [{ type: 'text', text: 'olá' }] });
    }) as unknown as typeof fetch;
    const out = await complete({ ...defaultConfig('anthropic'), apiKey: 'k' }, 'p', {
      fetchImpl: f,
    });
    expect(out).toBe('olá');
    expect(seen!.url).toBe('https://api.anthropic.com/v1/messages');
    const h = seen!.init.headers as Record<string, string>;
    expect(h['x-api-key']).toBe('k');
    expect(h.authorization).toBeUndefined();
  });
  it('erro HTTP vira LlmError com a mensagem do provedor', async () => {
    const f = (async () =>
      json({ error: { message: 'chave inválida' } }, 401)) as unknown as typeof fetch;
    await expect(
      complete({ ...defaultConfig('openai'), apiKey: 'k' }, 'p', { fetchImpl: f }),
    ).rejects.toThrow(/401: chave inválida/);
    await expect(
      complete({ ...defaultConfig('openai'), apiKey: 'k' }, 'p', { fetchImpl: f }),
    ).rejects.toBeInstanceOf(LlmError);
  });
});

import { describe, expect, it } from 'vitest';
import { complete, defaultConfig, isConfigured, makeJudge, LlmError, redactKey } from './adapter';
import { useSettings } from '@/store/settings';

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

  it('a chave não vai por http:// para servidor remoto (e a rede nem é chamada)', async () => {
    let chamou = false;
    const f = (async () => {
      chamou = true;
      return json({});
    }) as unknown as typeof fetch;
    const cfg = {
      ...defaultConfig('openai'),
      baseUrl: 'http://api.exemplo.com/v1',
      apiKey: 'sk-segredo-123',
    };
    await expect(complete(cfg, 'p', { fetchImpl: f })).rejects.toThrow(/https/);
    expect(chamou).toBe(false);
    await expect(
      complete({ ...cfg, baseUrl: 'ftp://x/v1' }, 'p', { fetchImpl: f }),
    ).rejects.toBeInstanceOf(LlmError);
    expect(chamou).toBe(false);
  });
  it('http://localhost continua valendo (Ollama, LM Studio)', async () => {
    const f = (async () =>
      json({ choices: [{ message: { content: 'ok' } }] })) as unknown as typeof fetch;
    const cfg = { ...defaultConfig('lmstudio'), apiKey: 'qualquer' };
    await expect(complete(cfg, 'p', { fetchImpl: f })).resolves.toBe('ok');
  });
  it('a chave só aparece no cabeçalho do provedor escolhido, nunca no corpo nem na URL', async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const f = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return json({ choices: [{ message: { content: 'ok' } }] });
    }) as unknown as typeof fetch;
    await complete({ ...defaultConfig('openai'), apiKey: 'sk-segredo-123' }, 'p', { fetchImpl: f });
    expect(seen).toHaveLength(1);
    expect(new URL(seen[0]!.url).host).toBe('api.openai.com');
    expect(seen[0]!.url).not.toContain('sk-segredo');
    expect(seen[0]!.init.body as string).not.toContain('sk-segredo');
  });
  it('erros que ecoam a chave são redigidos antes de chegar à tela', async () => {
    const f = (async () =>
      json(
        { error: { message: 'Chave sk-segredo-123 inválida' } },
        401,
      )) as unknown as typeof fetch;
    const e = await complete({ ...defaultConfig('openai'), apiKey: 'sk-segredo-123' }, 'p', {
      fetchImpl: f,
    }).catch((x: Error) => x);
    expect((e as Error).message).toContain('401');
    expect((e as Error).message).not.toContain('sk-segredo-123');
    const net = (async () => {
      throw new TypeError('falhou em https://x?key=sk-segredo-123');
    }) as unknown as typeof fetch;
    const e2 = await complete({ ...defaultConfig('openai'), apiKey: 'sk-segredo-123' }, 'p', {
      fetchImpl: net,
    }).catch((x: Error) => x);
    expect(e2).toBeInstanceOf(LlmError);
    expect((e2 as Error).message).not.toContain('sk-segredo-123');
    expect(redactKey('abc sk-segredo-123 def', 'sk-segredo-123')).toBe('abc *** def');
  });
  it('o juiz usa um sinal com tempo limite (provedor travado não trava a tela)', async () => {
    let signal: AbortSignal | undefined;
    const f = (async (_u: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return json({ choices: [{ message: { content: 'ok' } }] });
    }) as unknown as typeof fetch;
    const judge = makeJudge({ ...defaultConfig('openai'), apiKey: 'sk-abc-12345' }, f)!;
    await judge('p');
    expect(signal).toBeDefined();
    expect(signal!.aborted).toBe(false);
  });
  it('trocar de provedor apaga a chave (ela é do provedor que a emitiu)', () => {
    useSettings.getState().update({ apiKey: 'sk-da-openai' });
    useSettings.getState().setProvider('openrouter');
    expect(useSettings.getState().llm.apiKey).toBe('');
    useSettings.getState().update({ apiKey: 'sk-or-1' });
    useSettings.getState().setProvider('openrouter'); // mesmo provedor: mantém
    expect(useSettings.getState().llm.apiKey).toBe('sk-or-1');
  });

  it('padrão é sem LLM; endpoint custom exige URL e modelo, chave opcional', async () => {
    expect(defaultConfig().provider).toBe('none');
    expect(isConfigured(defaultConfig())).toBe(false);
    await expect(complete(defaultConfig(), 'p')).rejects.toBeInstanceOf(LlmError);
    expect(isConfigured(defaultConfig('custom'))).toBe(false);
    const cfg = { ...defaultConfig('custom'), baseUrl: 'https://api.exemplo.ai/v1', model: 'm' };
    expect(isConfigured(cfg)).toBe(true);
    const seen: string[] = [];
    const f = (async (u: string) => {
      seen.push(u);
      return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }));
    }) as unknown as typeof fetch;
    expect(await complete(cfg, 'p', { fetchImpl: f })).toBe('ok');
    expect(seen[0]).toBe('https://api.exemplo.ai/v1/chat/completions');
  });
});

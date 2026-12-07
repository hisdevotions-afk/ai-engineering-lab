import { describe, expect, it } from 'vitest';
import { defaultConfig, type LlmConfig } from './adapter';
import { effectiveEngine, engineLabel, makeCompleter, makeEngineJudge } from './engine';
import { buildOptions } from './useEngine';
import { sanitizeSettings } from '@/store/settings';
import { serverComplete, type ServerStatus } from '@/open/client';

const api: LlmConfig = {
  provider: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-x',
  apiKey: 'k',
};
const none = defaultConfig();
const status = (claude: boolean, codex: boolean): ServerStatus => ({
  llm: { configured: false, provider: 'none', model: '', baseUrl: '', keySet: false },
  open: { count: 0 },
  cli: { claude: { installed: claude }, codex: { installed: codex } },
});
const reply = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe('motor efetivo e rótulo', () => {
  it('"api" sem provedor configurado cai na rubrica', () => {
    expect(effectiveEngine('api', none)).toBe('rubric');
    expect(effectiveEngine('api', api)).toBe('api');
    expect(effectiveEngine('claude-cli', none)).toBe('claude-cli');
  });
  it('rótulos legíveis', () => {
    expect(engineLabel('rubric', none)).toBe('Rubrica local');
    expect(engineLabel('api', api)).toBe('gpt-x');
    expect(engineLabel('claude-cli', none)).toMatch(/Claude Code/);
    expect(engineLabel('codex-cli', none)).toMatch(/Codex/);
  });
});

describe('opções do seletor', () => {
  const by = (o: ReturnType<typeof buildOptions>, id: string) => o.find((x) => x.id === id)!;
  it('rubrica está sempre disponível', () => {
    for (const s of [null, undefined, status(false, false)])
      expect(by(buildOptions(none, s), 'rubric').disabledReason).toBeUndefined();
  });
  it('API só habilita com provedor configurado, e explica o motivo', () => {
    expect(by(buildOptions(none, null), 'api').disabledReason).toMatch(/Configure um provedor/);
    expect(by(buildOptions(api, null), 'api').disabledReason).toBeUndefined();
    expect(by(buildOptions(api, null), 'api').label).toContain('gpt-x');
  });
  it('CLIs: sem servidor, carregando, instalado e ausente', () => {
    expect(by(buildOptions(none, null), 'claude-cli').disabledReason).toMatch(/servidor local/);
    expect(by(buildOptions(none, undefined), 'claude-cli').disabledReason).toMatch(/Verificando/);
    const o = buildOptions(none, status(true, false));
    expect(by(o, 'claude-cli').disabledReason).toBeUndefined();
    expect(by(o, 'codex-cli').disabledReason).toMatch(/codex não foi encontrado/);
  });
});

describe('completer e juiz', () => {
  it('rubrica não tem completer nem juiz', () => {
    expect(makeCompleter('rubric', api)).toBeUndefined();
    expect(makeEngineJudge('rubric', api)).toBeUndefined();
    expect(makeCompleter('api', none)).toBeUndefined();
  });
  it('motor de assinatura chama o servidor local', async () => {
    let sent: { url: string; body: string } | undefined;
    const f = (async (url: string, init?: RequestInit) => {
      sent = { url, body: String(init?.body) };
      return new Response(JSON.stringify({ ok: true, text: 'resposta' }), { status: 200 });
    }) as unknown as typeof fetch;
    const c = makeCompleter('claude-cli', none, f)!;
    expect(await c('pergunta', { system: 'sis' })).toBe('resposta');
    expect(sent?.url).toBe('/api/complete');
    expect(JSON.parse(sent!.body)).toEqual({
      provider: 'claude-cli',
      prompt: 'pergunta',
      system: 'sis',
    });
    expect(await makeEngineJudge('codex-cli', none, f)!('p')).toBe('resposta');
  });
  it('serverComplete traduz falhas em mensagens', async () => {
    await expect(
      serverComplete(
        'codex-cli',
        'x',
        undefined,
        undefined,
        reply(409, { message: 'Escolha o Claude Code.' }),
      ),
    ).rejects.toThrow(/Escolha o Claude Code/);
    await expect(
      serverComplete('codex-cli', 'x', undefined, undefined, reply(500, 'nada')),
    ).rejects.toThrow(/respondeu 500/);
    await expect(
      serverComplete('codex-cli', 'x', undefined, undefined, (async () =>
        Promise.reject(new Error('x'))) as typeof fetch),
    ).rejects.toThrow(/servidor local/);
  });
});

describe('migração das configurações', () => {
  it('estado antigo com provedor configurado vira motor "api"', () => {
    expect(sanitizeSettings({ llm: api }).engine).toBe('api');
  });
  it('estado antigo sem provedor vira rubrica; lixo vira rubrica', () => {
    expect(sanitizeSettings({ llm: none }).engine).toBe('rubric');
    expect(sanitizeSettings('lixo').engine).toBe('rubric');
    expect(sanitizeSettings({ llm: api, engine: 'hack' }).engine).toBe('api');
  });
  it('preserva motor e modelo de CLI válidos e descarta inválidos', () => {
    const s = sanitizeSettings({
      llm: none,
      engine: 'claude-cli',
      cliModels: { 'claude-cli': 'opus', 'codex-cli': 42 },
    });
    expect(s.engine).toBe('claude-cli');
    expect(s.cliModels).toEqual({ 'claude-cli': 'opus', 'codex-cli': '' });
  });
});

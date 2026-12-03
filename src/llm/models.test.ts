import { describe, expect, it } from 'vitest';
import { defaultConfig, listModels, type LlmConfig } from './adapter';
import { engineLabel } from './engine';
import { currentModel, modelChoices } from './models';

const cli = { 'claude-cli': 'sonnet', 'codex-cli': '' } as const;
const llm = (provider: LlmConfig['provider'], model?: string): LlmConfig => ({
  ...defaultConfig(provider),
  ...(model ? { model } : {}),
  apiKey: 'k',
});
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('modelChoices', () => {
  it('rubrica não tem modelo', () => {
    expect(modelChoices('rubric', llm('none'), cli)).toEqual([]);
  });
  it('Claude Code: padrão da conta + aliases, e mantém um modelo digitado', () => {
    expect(ids(modelChoices('claude-cli', llm('none'), cli))).toEqual([
      '',
      'sonnet',
      'opus',
      'haiku',
    ]);
    expect(
      ids(modelChoices('claude-cli', llm('none'), { ...cli, 'claude-cli': 'claude-opus-5-5' })),
    ).toContain('claude-opus-5-5');
  });
  it('Codex: só o padrão da conta, mais o que o aluno digitou', () => {
    expect(ids(modelChoices('codex-cli', llm('none'), cli))).toEqual(['']);
    expect(ids(modelChoices('codex-cli', llm('none'), { ...cli, 'codex-cli': 'gpt-5' }))).toEqual([
      '',
      'gpt-5',
    ]);
  });
  it('API: modelo atual primeiro, sem repetir, com sugestões do provedor e lista do servidor', () => {
    const o = ids(modelChoices('api', llm('openai', 'gpt-4o'), cli));
    expect(o[0]).toBe('gpt-4o');
    expect(o).toContain('gpt-4o-mini');
    expect(new Set(o).size).toBe(o.length);
    expect(ids(modelChoices('api', llm('ollama', 'llama3.1'), cli, ['qwen3', 'llama3.1']))).toEqual(
      ['llama3.1', 'qwen3'],
    );
  });
  it('currentModel por motor', () => {
    expect(currentModel('api', llm('openai', 'x'), cli)).toBe('x');
    expect(currentModel('claude-cli', llm('none'), cli)).toBe('sonnet');
    expect(currentModel('rubric', llm('none'), cli)).toBe('');
  });
});

describe('rótulo com modelo', () => {
  it('CLI mostra o modelo; vazio mostra só o nome', () => {
    expect(engineLabel('claude-cli', llm('none'), cli)).toBe('Claude Code · sonnet');
    expect(engineLabel('codex-cli', llm('none'), cli)).toBe('Codex');
  });
});

describe('listModels', () => {
  const reply = (status: number, body: unknown) =>
    (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
  it('lê o catálogo OpenAI-compatível', async () => {
    expect(
      await listModels(llm('ollama'), {
        fetchImpl: reply(200, { data: [{ id: 'a' }, { id: 7 }, { id: 'b' }] }),
      }),
    ).toEqual(['a', 'b']);
  });
  it('falha, formato estranho e provedores sem catálogo viram lista vazia', async () => {
    expect(await listModels(llm('ollama'), { fetchImpl: reply(500, {}) })).toEqual([]);
    expect(
      await listModels(llm('ollama'), {
        fetchImpl: (async () => Promise.reject(new Error('x'))) as typeof fetch,
      }),
    ).toEqual([]);
    expect(
      await listModels(llm('anthropic'), { fetchImpl: reply(200, { data: [{ id: 'a' }] }) }),
    ).toEqual([]);
    expect(await listModels(defaultConfig(), {})).toEqual([]);
  });
  it('não manda a chave por http para servidor remoto', async () => {
    let called = false;
    const f = (async () => ((called = true), new Response('{}'))) as typeof fetch;
    expect(
      await listModels(
        { ...llm('custom'), baseUrl: 'http://api.exemplo.com/v1' },
        { fetchImpl: f },
      ),
    ).toEqual([]);
    expect(called).toBe(false);
  });
});

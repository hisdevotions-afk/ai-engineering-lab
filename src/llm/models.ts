// Modelos oferecidos no seletor: sugestões por motor, sempre com a opção de digitar outro.
import { PRESETS, type LlmConfig, type Provider } from './adapter';
import type { Engine } from './engine';
import { CLI_PROVIDERS, type CliProvider } from '@/open/providers';

export interface ModelChoice {
  /** Valor gravado ('' = padrão da conta, só nos CLIs). */
  id: string;
  label: string;
}

/** Provedores cujo catálogo vem do próprio servidor (GET /models); nos demais, só sugestões. */
export const LISTS_MODELS: readonly Provider[] = ['ollama', 'lmstudio', 'custom'];

const EXTRAS: Partial<Record<Provider, string[]>> = {
  openai: ['gpt-4o-mini', 'gpt-4o'],
  anthropic: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'],
  openrouter: [
    'meta-llama/llama-3.1-8b-instruct',
    'anthropic/claude-sonnet-5-5',
    'openai/gpt-4o-mini',
  ],
};

export const DEFAULT_MODEL_LABEL = 'Padrão da conta';

const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];

/** Modelo atualmente escolhido para o motor ('' quando é o padrão da conta). */
export const currentModel = (
  engine: Engine,
  llm: LlmConfig,
  cliModels: Record<CliProvider, string>,
): string => (engine === 'api' ? llm.model : engine === 'rubric' ? '' : cliModels[engine]);

export function modelChoices(
  engine: Engine,
  llm: LlmConfig,
  cliModels: Record<CliProvider, string>,
  listed: readonly string[] = [],
): ModelChoice[] {
  if (engine === 'rubric') return [];
  const current = currentModel(engine, llm, cliModels);
  if (engine === 'api') {
    const ids = uniq([
      current,
      ...listed,
      PRESETS[llm.provider].model,
      ...(EXTRAS[llm.provider] ?? []),
    ]);
    return ids.map((id) => ({ id, label: id }));
  }
  const ids = uniq([...CLI_PROVIDERS[engine].models, current]);
  return [{ id: '', label: DEFAULT_MODEL_LABEL }, ...ids.map((id) => ({ id, label: id }))];
}

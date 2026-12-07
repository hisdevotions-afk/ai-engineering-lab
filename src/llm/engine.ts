// "Motor" de IA escolhido pelo aluno: um conceito só para o seletor, a avaliação e a geração de trilhas.
import { complete, isConfigured, PRESETS, timeoutSignal, type LlmConfig } from './adapter';
import type { LlmJudge } from '@/engine/evaluate';
import { serverComplete } from '@/open/client';
import type { CliProvider } from '@/open/providers';

export type Engine = 'rubric' | 'api' | CliProvider;
export const ENGINES: readonly Engine[] = ['rubric', 'api', 'claude-cli', 'codex-cli'];
export const isEngine = (x: unknown): x is Engine =>
  typeof x === 'string' && (ENGINES as readonly string[]).includes(x);

export const API_JUDGE_TIMEOUT_MS = 20_000;
/** Um CLI de assinatura sobe um processo por chamada: precisa de mais folga que uma API. */
export const CLI_JUDGE_TIMEOUT_MS = 90_000;

/** "api" sem provedor configurado não é um motor de verdade: cai na rubrica. */
export const effectiveEngine = (engine: Engine, llm: LlmConfig): Engine =>
  engine === 'api' && !isConfigured(llm) ? 'rubric' : engine;

export function engineLabel(
  engine: Engine,
  llm: LlmConfig,
  cliModels?: Partial<Record<CliProvider, string>>,
): string {
  if (engine === 'claude-cli' || engine === 'codex-cli') {
    const name = engine === 'claude-cli' ? 'Claude Code' : 'Codex';
    const m = cliModels?.[engine]?.trim();
    return m ? `${name} · ${m}` : name;
  }
  if (engine === 'api') return llm.model || PRESETS[llm.provider].label;
  return 'Rubrica local';
}

export type Completer = (
  prompt: string,
  opts?: { system?: string; signal?: AbortSignal },
) => Promise<string>;

/** Função que chama o modelo do motor ativo; undefined na rubrica. */
export function makeCompleter(
  engine: Engine,
  llm: LlmConfig,
  fetchImpl?: typeof fetch,
): Completer | undefined {
  if (engine === 'api') {
    if (!isConfigured(llm)) return undefined;
    return (prompt, o) => complete(llm, prompt, { ...o, fetchImpl });
  }
  if (engine === 'rubric') return undefined;
  return (prompt, o) => serverComplete(engine, prompt, o?.system, o?.signal, fetchImpl);
}

export function makeEngineJudge(
  engine: Engine,
  llm: LlmConfig,
  fetchImpl?: typeof fetch,
): LlmJudge | undefined {
  const completer = makeCompleter(engine, llm, fetchImpl);
  if (!completer) return undefined;
  const ms = engine === 'api' ? API_JUDGE_TIMEOUT_MS : CLI_JUDGE_TIMEOUT_MS;
  return (prompt) => completer(prompt, { signal: timeoutSignal(ms) });
}

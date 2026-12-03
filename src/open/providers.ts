// Provedores do servidor local: os do navegador (API com chave) mais os CLIs de assinatura.
import { PRESETS, type LlmConfig, type Provider } from '@/llm/adapter';

export type CliProvider = 'claude-cli' | 'codex-cli';
export type ServerProvider = Provider | CliProvider;
export type ServerConfig = Omit<LlmConfig, 'provider'> & { provider: ServerProvider };

export const CLI_PROVIDERS: Record<
  CliProvider,
  { label: string; command: string; models: string[]; hint: string }
> = {
  'claude-cli': {
    label: 'Claude Code (sua assinatura Claude Pro/Max)',
    command: 'claude',
    models: ['sonnet', 'opus', 'haiku'],
    hint: 'Instale o Claude Code e entre com a sua conta (claude auth login). Modelo: sonnet, opus ou haiku.',
  },
  'codex-cli': {
    label: 'Codex CLI (sua assinatura ChatGPT Plus/Pro)',
    command: 'codex',
    models: [],
    hint: 'Instale o Codex CLI e entre com o ChatGPT (codex login). O modelo é opcional; vazio usa o padrão da sua conta.',
  },
};

export const isCliProvider = (p: string): p is CliProvider => Object.hasOwn(CLI_PROVIDERS, p);
export const isServerProvider = (p: unknown): p is ServerProvider =>
  typeof p === 'string' && (Object.hasOwn(PRESETS, p) || isCliProvider(p));

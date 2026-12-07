// Provedores do servidor local: os do navegador (API com chave) mais os CLIs de assinatura.
import { PRESETS, type LlmConfig, type Provider } from '@/llm/adapter';

export type CliProvider = 'claude-cli' | 'codex-cli';
export type CodexAccount = 'chatgpt' | 'api-key' | 'signed-out' | 'unknown';
export type CliStatus = { installed: boolean; version?: string; account?: CodexAccount };

export const CODEX_LOGIN_HINT =
  'Entre com sua conta ChatGPT no terminal (codex login), depois verifique novamente.';

export type ServerProvider = Provider | CliProvider;
export type ServerConfig = Omit<LlmConfig, 'provider'> & { provider: ServerProvider };

export const CLI_PROVIDERS: Record<
  CliProvider,
  { label: string; command: string; models: string[]; hint: string }
> = {
  'claude-cli': {
    label: 'Claude Code CLI',
    command: 'claude',
    models: ['sonnet', 'opus', 'haiku'],
    hint: 'Use o CLI oficial instalado. A autenticação e a cobrança seguem a configuração do Claude Code. Modelo: sonnet, opus ou haiku.',
  },
  'codex-cli': {
    label: 'Codex CLI (conta ChatGPT)',
    command: 'codex',
    models: [],
    hint: 'Instale o Codex CLI e use codex login para entrar com o ChatGPT. O uso segue os limites da conta. Deixe o modelo vazio para usar o padrão.',
  },
};

export const isCliProvider = (p: string): p is CliProvider => Object.hasOwn(CLI_PROVIDERS, p);
export const isServerProvider = (p: unknown): p is ServerProvider =>
  typeof p === 'string' && (Object.hasOwn(PRESETS, p) || isCliProvider(p));

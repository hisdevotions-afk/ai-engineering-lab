// Escolhe como o servidor chama o modelo: API com chave (adaptador) ou CLI de assinatura.
import { complete, isConfigured, timeoutSignal } from '@/llm/adapter';
import type { Complete } from '@/open/pipeline';
import { isCliProvider, type ServerConfig } from '@/open/providers';
import { completeCli } from './cli';

export const isReady = (c: ServerConfig): boolean =>
  isCliProvider(c.provider)
    ? true
    : c.provider !== 'none' && isConfigured({ ...c, provider: c.provider });

export function makeComplete(
  c: ServerConfig,
  o: { timeoutMs: number; fetchImpl?: typeof fetch },
): Complete {
  if (isCliProvider(c.provider)) {
    const kind = c.provider;
    return ({ system, prompt }) =>
      completeCli(kind, { system, prompt, model: c.model, timeoutMs: o.timeoutMs });
  }
  const cfg = {
    ...c,
    provider: c.provider as Exclude<ServerConfig['provider'], 'claude-cli' | 'codex-cli'>,
  };
  return ({ system, prompt, maxTokens }) =>
    complete(cfg, prompt, {
      system,
      maxTokens,
      fetchImpl: o.fetchImpl,
      signal: timeoutSignal(o.timeoutMs),
    });
}

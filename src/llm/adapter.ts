import type { LlmJudge } from '@/engine/evaluate';

export type Provider = 'openai' | 'ollama' | 'lmstudio' | 'openrouter' | 'anthropic';

export interface LlmConfig {
  provider: Provider;
  baseUrl: string;
  model: string;
  /** Fica só no localStorage do navegador. Nunca vai para o repositório nem para telemetria. */
  apiKey: string;
}

export const PRESETS: Record<
  Provider,
  { label: string; baseUrl: string; model: string; needsKey: boolean }
> = {
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    needsKey: true,
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    needsKey: true,
  },
  ollama: {
    label: 'Ollama (local)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.1',
    needsKey: false,
  },
  lmstudio: {
    label: 'LM Studio (local)',
    baseUrl: 'http://localhost:1234/v1',
    model: 'local-model',
    needsKey: false,
  },
  anthropic: {
    label: 'Anthropic',
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-haiku-4-5',
    needsKey: true,
  },
};

export const defaultConfig = (provider: Provider = 'openai'): LlmConfig => ({
  provider,
  baseUrl: PRESETS[provider].baseUrl,
  model: PRESETS[provider].model,
  apiKey: '',
});

/** O LLM só é usado se estiver configurado; sem isso, tudo cai na rubrica. */
export function isConfigured(c: LlmConfig | undefined): c is LlmConfig {
  if (!c || !c.model.trim() || !c.baseUrl.trim()) return false;
  return !PRESETS[c.provider].needsKey || c.apiKey.trim().length > 0;
}

type Fetch = typeof fetch;
const trimSlash = (s: string) => s.replace(/\/+$/, '');

export class LlmError extends Error {}

async function readError(res: Response): Promise<string> {
  try {
    const j = (await res.json()) as { error?: { message?: string } | string };
    const e = j.error;
    return typeof e === 'string' ? e : (e?.message ?? res.statusText);
  } catch {
    return res.statusText;
  }
}

export async function complete(
  config: LlmConfig,
  prompt: string,
  opts: { signal?: AbortSignal; fetchImpl?: Fetch; system?: string } = {},
): Promise<string> {
  const f = opts.fetchImpl ?? fetch;
  const base = trimSlash(config.baseUrl);
  if (config.provider === 'anthropic') {
    const res = await f(`${base}/v1/messages`, {
      method: 'POST',
      signal: opts.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 600,
        ...(opts.system ? { system: opts.system } : {}),
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new LlmError(`Anthropic ${res.status}: ${await readError(res)}`);
    const j = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = j.content
      ?.filter((b) => b.type === 'text')
      .map((b) => b.text ?? '')
      .join('');
    if (!text) throw new LlmError('Resposta vazia do provedor.');
    return text;
  }
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (config.apiKey.trim()) headers.authorization = `Bearer ${config.apiKey}`;
  const res = await f(`${base}/chat/completions`, {
    method: 'POST',
    signal: opts.signal,
    headers,
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      messages: [
        ...(opts.system ? [{ role: 'system', content: opts.system }] : []),
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok)
    throw new LlmError(`${PRESETS[config.provider].label} ${res.status}: ${await readError(res)}`);
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new LlmError('Resposta vazia do provedor.');
  return text;
}

/** Juiz para o motor: undefined quando não há LLM configurado. */
export function makeJudge(config: LlmConfig | undefined, fetchImpl?: Fetch): LlmJudge | undefined {
  if (!isConfigured(config)) return undefined;
  return (prompt) => complete(config, prompt, { fetchImpl });
}

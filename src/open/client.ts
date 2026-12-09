// Cliente da API local (modo aberto). Sem servidor (preview estático), `fetchStatus` devolve undefined.
import { useEffect, useState } from 'react';
import type { Concept } from '@/engine/types';
import type { CliProvider, CliStatus, ServerConfig } from './providers';

export interface ServerStatus {
  llm: { configured: boolean; provider: string; model: string; baseUrl: string; keySet: boolean };
  open: { count: number };
  cli: Record<'claude' | 'codex', CliStatus>;
}

export type GenerateOutcome =
  | { ok: true; topic: string; goal: string; concepts: Concept[] }
  | { ok: false; code: string; message: string };

/** Tempo máximo de espera pela geração (o servidor corta em 3 min por chamada ao provedor). */
export const GENERATE_WAIT_MS = 6 * 60_000;

export async function fetchStatus(
  f: typeof fetch = fetch,
  fresh = false,
): Promise<ServerStatus | undefined> {
  try {
    const res = await f(fresh ? '/api/status?refresh=1' : '/api/status');
    if (!res.ok) return undefined;
    const j = (await res.json()) as ServerStatus;
    return j?.llm && j.open && j.cli ? j : undefined;
  } catch {
    return undefined;
  }
}

async function send<T>(f: typeof fetch, method: string, path: string, body: unknown, ms: number) {
  const res = await f(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    json = undefined;
  }
  return { res, json: json as T };
}

export async function requestGenerate(
  topic: string,
  f: typeof fetch = fetch,
): Promise<GenerateOutcome> {
  try {
    const { res, json } = await send<Partial<GenerateOutcome>>(
      f,
      'POST',
      '/api/open/generate',
      { topic },
      GENERATE_WAIT_MS,
    );
    if (res.ok && json?.ok === true) return json as GenerateOutcome;
    const e = json as { code?: string; message?: string } | undefined;
    return {
      ok: false,
      code: e?.code ?? 'llm_error',
      message: e?.message ?? `O servidor respondeu ${res.status}.`,
    };
  } catch {
    return {
      ok: false,
      code: 'unreachable',
      message: 'Não consegui falar com o servidor local. Ele está rodando (npm run dev)?',
    };
  }
}

/** Chamada de texto simples pelo servidor (usada pelos motores de assinatura, que só rodam lá). */
export async function serverComplete(
  provider: CliProvider,
  prompt: string,
  system?: string,
  signal?: AbortSignal,
  f: typeof fetch = fetch,
): Promise<string> {
  let res: Response;
  try {
    res = await f('/api/complete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider, prompt, system }),
      signal,
    });
  } catch {
    throw new Error('Não consegui falar com o servidor local. Ele está rodando (npm run dev)?');
  }
  const j = (await res.json().catch(() => undefined)) as
    { text?: string; message?: string } | undefined;
  if (!res.ok || typeof j?.text !== 'string')
    throw new Error(j?.message ?? `O servidor respondeu ${res.status}.`);
  return j.text;
}

export async function saveServerConfig(
  llm: ServerConfig,
  f: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { res, json } = await send<{ message?: string }>(f, 'PUT', '/api/config', llm, 15_000);
    return res.ok ? { ok: true } : { ok: false, message: json?.message ?? `Erro ${res.status}.` };
  } catch {
    return { ok: false, message: 'Não consegui falar com o servidor local.' };
  }
}

/** Estado do servidor local: `undefined` enquanto carrega, `null` se não há servidor. */
export function useServerStatus(): {
  status: ServerStatus | null | undefined;
  refresh: () => void;
} {
  const [status, setStatus] = useState<ServerStatus | null | undefined>();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    void fetchStatus(fetch, tick > 0).then((s) => live && setStatus(s ?? null));
    return () => void (live = false);
  }, [tick]);
  return { status, refresh: () => setTick((t) => t + 1) };
}

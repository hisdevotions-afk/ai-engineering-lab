import type { Option } from '@/engine/types';

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Embaralha de forma estável por item, para a alternativa correta não ter posição fixa. */
export function shuffled(options: Option[], seed: string): Option[] {
  const out = options.slice();
  let h = hash(seed);
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Rótulo de cada parada de CONFIDENCE_STOPS (0, 30, 50, 70, 90, 100). */
export const CONFIDENCE_LABELS = [
  'Acho que errei',
  'Pouca certeza',
  'Cara ou coroa',
  'Provável',
  'Bastante certeza',
  'Tenho certeza',
] as const;

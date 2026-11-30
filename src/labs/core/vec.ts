/** Matemática de vetores em TS puro — leia o código, ele é curto de propósito. */
export type Vec = readonly number[];
export type Metric = 'cosine' | 'dot' | 'euclidean';

export function dot(a: Vec, b: Vec): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] ?? 0) * (b[i] ?? 0);
  return s;
}
export const norm = (a: Vec): number => Math.sqrt(dot(a, a));

export function cosine(a: Vec, b: Vec): number {
  const d = norm(a) * norm(b);
  return d === 0 ? 0 : dot(a, b) / d;
}
export function euclidean(a: Vec, b: Vec): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    s += d * d;
  }
  return Math.sqrt(s);
}
export function normalize(a: Vec): number[] {
  const n = norm(a);
  return n === 0 ? [...a] : a.map((x) => x / n);
}

/** Pontuação em que MAIOR = mais parecido. Para euclidiana usamos a distância negativa. */
export function similarity(metric: Metric, a: Vec, b: Vec): number {
  if (metric === 'cosine') return cosine(a, b);
  if (metric === 'dot') return dot(a, b);
  return -euclidean(a, b);
}

export interface Scored {
  id: string;
  score: number;
}
export interface Indexed {
  id: string;
  vector: Vec;
}

/** Busca exata (brute-force): compara a consulta com TODOS os vetores. */
export function topK(items: readonly Indexed[], query: Vec, metric: Metric, k: number): Scored[] {
  return items
    .map((it) => ({ id: it.id, score: similarity(metric, query, it.vector) }))
    .sort((x, y) => y.score - x.score || x.id.localeCompare(y.id))
    .slice(0, Math.max(0, k));
}

/** Gerador pseudoaleatório determinístico (mulberry32), para resultados reproduzíveis. */
export function seededRandom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

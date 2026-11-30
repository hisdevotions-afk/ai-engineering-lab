import { tokenize } from './text';

export interface Bm25Index {
  ids: string[];
  tfs: Map<string, number>[];
  lens: number[];
  df: Map<string, number>;
  avgLen: number;
}

export function buildBm25(docs: readonly { id: string; text: string }[]): Bm25Index {
  const tfs = docs.map((d) => {
    const m = new Map<string, number>();
    for (const t of tokenize(d.text)) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  });
  const df = new Map<string, number>();
  for (const m of tfs) for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const lens = tfs.map((m) => [...m.values()].reduce((a, b) => a + b, 0));
  return {
    ids: docs.map((d) => d.id),
    tfs,
    lens,
    df,
    avgLen: lens.reduce((a, b) => a + b, 0) / (lens.length || 1),
  };
}

export function bm25Search(index: Bm25Index, query: string, k = 5, k1 = 1.5, b = 0.75) {
  const N = index.ids.length;
  const q = tokenize(query);
  return index.ids
    .map((id, i) => {
      let score = 0;
      for (const t of q) {
        const f = index.tfs[i]!.get(t) ?? 0;
        if (!f) continue;
        const n = index.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * index.lens[i]!) / index.avgLen));
      }
      return { id, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b2) => b2.score - a.score || a.id.localeCompare(b2.id))
    .slice(0, k);
}

import {
  euclidean,
  seededRandom,
  similarity,
  type Indexed,
  type Metric,
  type Scored,
  type Vec,
} from './vec';

export interface IvfIndex {
  centroids: number[][];
  /** lists[c] = índices (em `items`) dos vetores do cluster c */
  lists: number[][];
  items: readonly Indexed[];
}

/** k-means determinístico (inicialização k-means++ com semente fixa). */
export function kmeans(data: readonly Vec[], k: number, seed = 7, iterations = 25) {
  const rnd = seededRandom(seed);
  const n = data.length;
  k = Math.max(1, Math.min(k, n));
  const centroids: number[][] = [[...data[Math.floor(rnd() * n)]!]];
  while (centroids.length < k) {
    const d2 = data.map((p) => Math.min(...centroids.map((c) => euclidean(p, c) ** 2)));
    const total = d2.reduce((a, b) => a + b, 0);
    let r = rnd() * total;
    let pick = 0;
    for (let i = 0; i < n; i++) {
      r -= d2[i]!;
      if (r <= 0) {
        pick = i;
        break;
      }
    }
    centroids.push([...data[pick]!]);
  }
  let assign = new Array<number>(n).fill(0);
  for (let it = 0; it < iterations; it++) {
    assign = data.map((p) => {
      let best = 0;
      let bd = Infinity;
      centroids.forEach((c, ci) => {
        const d = euclidean(p, c);
        if (d < bd) {
          bd = d;
          best = ci;
        }
      });
      return best;
    });
    const dims = data[0]?.length ?? 0;
    centroids.forEach((_, ci) => {
      const members = data.filter((_, i) => assign[i] === ci);
      if (!members.length) return;
      centroids[ci] = Array.from(
        { length: dims },
        (_, j) => members.reduce((s, m) => s + (m[j] ?? 0), 0) / members.length,
      );
    });
  }
  return { centroids, assign };
}

export function buildIvf(items: readonly Indexed[], nlist: number, seed = 7): IvfIndex {
  const { centroids, assign } = kmeans(
    items.map((i) => i.vector),
    nlist,
    seed,
  );
  const lists: number[][] = centroids.map(() => []);
  assign.forEach((c, i) => lists[c]!.push(i));
  return { centroids, lists, items };
}

export interface IvfResult {
  results: Scored[];
  /** quantas comparações de vetor foram feitas (centróides + candidatos) */
  comparisons: number;
  probedClusters: number[];
  candidates: string[];
}

/** Busca aproximada: olha só os `nprobe` clusters cujos centróides estão mais perto da consulta. */
export function ivfSearch(
  index: IvfIndex,
  query: Vec,
  metric: Metric,
  k: number,
  nprobe: number,
): IvfResult {
  const ranked = index.centroids
    .map((c, ci) => ({ ci, s: similarity(metric, query, c) }))
    .sort((a, b) => b.s - a.s || a.ci - b.ci)
    .slice(0, Math.max(1, nprobe))
    .map((x) => x.ci);
  const candidates = ranked.flatMap((ci) => index.lists[ci]!.map((i) => index.items[i]!));
  const results = candidates
    .map((it) => ({ id: it.id, score: similarity(metric, query, it.vector) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, k);
  return {
    results,
    comparisons: index.centroids.length + candidates.length,
    probedClusters: ranked,
    candidates: candidates.map((c) => c.id),
  };
}

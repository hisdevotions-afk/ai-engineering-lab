import { CORPUS } from './corpus';
import { buildIvf, ivfSearch, type IvfIndex } from './ivf';
import { pca2d } from './pca';
import { seededRandom, topK, type Indexed, type Metric, type Scored } from './vec';

export type SearchMode = 'brute' | 'ivf';

/**
 * Para mostrar que produto interno ≠ cosseno, "desnormalizamos" o corpus: cada vetor ganha um
 * comprimento determinístico entre 0,5 e 3. (Com vetores normalizados, cosseno e produto interno
 * dão o MESMO ranking.)
 */
export function corpusVectors(normalized: boolean): Indexed[] {
  const rnd = seededRandom(42);
  return CORPUS.items.map((it) => {
    const scale = normalized ? 1 : 0.5 + rnd() * 2.5;
    return { id: it.id, vector: it.vector.map((x) => x * scale) };
  });
}

const ivfCache = new Map<string, IvfIndex>();
export function getIvf(normalized: boolean, nlist: number): IvfIndex {
  const key = `${normalized}:${nlist}`;
  let idx = ivfCache.get(key);
  if (!idx) {
    idx = buildIvf(corpusVectors(normalized), nlist);
    ivfCache.set(key, idx);
  }
  return idx;
}

export interface SearchParams {
  queryVector: readonly number[];
  metric: Metric;
  k: number;
  mode: SearchMode;
  normalized: boolean;
  nlist: number;
  nprobe: number;
}
export interface SearchOutcome {
  results: Scored[];
  comparisons: number;
  /** top-k exato, para medir quanto a busca aproximada acertou */
  exact: Scored[];
  recallVsExact: number;
  probedClusters: number[];
  /** cluster de cada vetor do corpus (só IVF) */
  assignment: Map<string, number>;
}

export function search(p: SearchParams): SearchOutcome {
  const items = corpusVectors(p.normalized);
  const exact = topK(items, p.queryVector, p.metric, p.k);
  if (p.mode === 'brute') {
    return {
      results: exact,
      comparisons: items.length,
      exact,
      recallVsExact: 1,
      probedClusters: [],
      assignment: new Map(),
    };
  }
  const index = getIvf(p.normalized, p.nlist);
  const r = ivfSearch(index, p.queryVector, p.metric, p.k, p.nprobe);
  const assignment = new Map<string, number>();
  index.lists.forEach((list, ci) => list.forEach((i) => assignment.set(items[i]!.id, ci)));
  const hit = r.results.filter((x) => exact.some((e) => e.id === x.id)).length;
  return {
    results: r.results,
    comparisons: r.comparisons,
    exact,
    recallVsExact: exact.length ? hit / exact.length : 1,
    probedClusters: r.probedClusters,
    assignment,
  };
}

/** Projeção 2D dos centróides do IVF no mesmo PCA do corpus. */
export function projectCorpus(normalized: boolean) {
  const items = corpusVectors(normalized);
  const pca = pca2d(items.map((i) => i.vector));
  return { items, pca };
}

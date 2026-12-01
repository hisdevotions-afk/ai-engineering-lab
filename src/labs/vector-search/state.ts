import type { Metric } from '../core/vec';

/** Estado exposto pelo lab Busca vetorial via onStateChange. */
export interface VectorSearchState {
  /** texto da consulta */
  query: string;
  metric: Metric;
  k: number;
  mode: 'brute' | 'ivf';
  /** ids do corpus retornados, melhor primeiro */
  results: string[];
  /** quantas comparações de vetor foram feitas */
  comparisons: number;
  /** vetores normalizados? (se não, produto interno ≠ cosseno) */
  normalized: boolean;
  /** só IVF: fração do top-k exato que a busca aproximada encontrou (1 = igual ao exato) */
  recallVsExact: number;
}
export interface VectorSearchInitial {
  query?: string;
  metric?: Metric;
  k?: number;
  mode?: 'brute' | 'ivf';
}

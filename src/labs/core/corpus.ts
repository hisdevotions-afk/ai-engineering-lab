import data from './data/corpus.json';
import type { Vec } from './vec';

export interface CorpusItem {
  id: string;
  topic: string;
  text: string;
  vector: Vec;
}
export interface CorpusQuery {
  id: string;
  text: string;
  vector: Vec;
}
interface CorpusFile {
  version: number;
  model: string;
  dims: number;
  topics: Record<string, string>;
  items: CorpusItem[];
  queries: CorpusQuery[];
}
/** Vetores pré-computados com um modelo real (ver scripts/gen-embeddings.mjs). */
export const CORPUS = data as CorpusFile;

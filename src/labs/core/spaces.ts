import { CORPUS } from './corpus';
import { hashEmbed } from './hashing';
import { pca2d, type Pca2D } from './pca';
import { topK, type Scored, type Vec } from './vec';

export type EmbeddingModel = 'real' | 'didatico';

export interface Space {
  model: EmbeddingModel;
  vectors: { id: string; vector: Vec }[];
  pca: Pca2D;
}

const cache = new Map<EmbeddingModel, Space>();

/** Espaço vetorial do corpus em cada modelo (real = pré-computado; didático = hashing de n-gramas). */
export function getSpace(model: EmbeddingModel): Space {
  const hit = cache.get(model);
  if (hit) return hit;
  const vectors = CORPUS.items.map((i) => ({
    id: i.id,
    vector: model === 'real' ? i.vector : hashEmbed(i.text),
  }));
  const space = { model, vectors, pca: pca2d(vectors.map((v) => v.vector)) };
  cache.set(model, space);
  return space;
}

/**
 * Vetor de uma frase em um modelo. O modelo real só existe para as frases prontas (não há modelo
 * neural no navegador); o didático embute qualquer texto. Devolve null quando não é possível.
 */
export function embedText(model: EmbeddingModel, text: string): Vec | null {
  const t = text.trim();
  if (!t) return null;
  if (model === 'didatico') return hashEmbed(t);
  return (
    CORPUS.queries.find((q) => q.text === t)?.vector ??
    CORPUS.items.find((i) => i.text === t)?.vector ??
    null
  );
}

export function nearestInCorpus(model: EmbeddingModel, text: string, k = 5): Scored[] {
  const v = embedText(model, text);
  return v ? topK(getSpace(model).vectors, v, 'cosine', k) : [];
}

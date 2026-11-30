import { buildBm25, bm25Search } from './bm25';
import { chunkText, type ChunkStrategy } from './chunkers';
import { hashEmbed } from './hashing';
import { topK, type Scored } from './vec';
import { splitSentences, tokenize } from './text';

export type Retriever = 'vector' | 'bm25' | 'hybrid';
export interface RagConfig {
  chunker: ChunkStrategy;
  chunkSize: number;
  overlap: number;
  retriever: Retriever;
  reranker: boolean;
  topK: number;
}
export interface RagChunk {
  id: string;
  docId: string;
  text: string;
}
export interface RagTrace {
  chunks: RagChunk[];
  retrieved: Scored[];
  reranked: Scored[] | null;
  /** ids finais entregues ao gerador */
  finalIds: string[];
  prompt: string;
  answer: string;
}
export const DEFAULT_RAG: RagConfig = {
  chunker: 'recursive',
  chunkSize: 160,
  overlap: 0,
  retriever: 'vector',
  reranker: false,
  topK: 3,
};

export function makeChunks(
  docs: readonly { id: string; text: string }[],
  cfg: Pick<RagConfig, 'chunker' | 'chunkSize' | 'overlap'>,
): RagChunk[] {
  return docs.flatMap((d) =>
    chunkText(cfg.chunker, d.text, cfg.chunkSize, cfg.overlap).map((c) => ({
      id: `${d.id}#${c.index}`,
      docId: d.id,
      text: c.text,
    })),
  );
}

/** Fusão de rankings por Reciprocal Rank Fusion (RRF). */
export function rrf(lists: Scored[][], k = 60): Scored[] {
  const m = new Map<string, number>();
  for (const l of lists) l.forEach((x, i) => m.set(x.id, (m.get(x.id) ?? 0) + 1 / (k + i + 1)));
  return [...m]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export function retrieve(
  chunks: readonly RagChunk[],
  query: string,
  retriever: Retriever,
  k: number,
): Scored[] {
  const vec = () =>
    topK(
      chunks.map((c) => ({ id: c.id, vector: hashEmbed(c.text) })),
      hashEmbed(query),
      'cosine',
      Math.max(k, chunks.length),
    ).filter((x) => x.score > 0);
  const lex = () => bm25Search(buildBm25(chunks), query, chunks.length);
  if (retriever === 'vector') return vec().slice(0, k);
  if (retriever === 'bm25') return lex().slice(0, k);
  return rrf([vec(), lex()]).slice(0, k);
}

const stem = (w: string) => w.slice(0, 5);
/**
 * Reranker didático: relê cada candidato junto com a pergunta. Pontua a cobertura dos termos
 * da pergunta (por radical) e dá bônus quando eles aparecem perto uns dos outros.
 * Um reranker real é um modelo cross-encoder; este só mostra a ideia de "reler com mais cuidado".
 */
export function rerank(chunks: readonly RagChunk[], query: string, candidates: Scored[]): Scored[] {
  const q = [...new Set(tokenize(query).map(stem))];
  const byId = new Map(chunks.map((c) => [c.id, c]));
  return candidates
    .map((c) => {
      const toks = tokenize(byId.get(c.id)?.text ?? '').map(stem);
      const hit = q.filter((t) => toks.includes(t));
      const pos = hit.map((t) => toks.indexOf(t));
      const span = pos.length > 1 ? Math.max(...pos) - Math.min(...pos) + 1 : 1;
      const proximity = pos.length > 1 ? hit.length / span : 0;
      return { id: c.id, score: hit.length / (q.length || 1) + 0.15 * proximity };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export function buildPrompt(question: string, contexts: readonly string[]): string {
  const ctx = contexts.map((c, i) => `[${i + 1}] ${c}`).join('\n');
  return `Responda usando SOMENTE o contexto abaixo. Se não souber, diga que não encontrou.\n\nContexto:\n${ctx || '(vazio)'}\n\nPergunta: ${question}\nResposta:`;
}

/** Gerador MOCK determinístico: devolve a sentença do contexto que mais combina com a pergunta. */
export function mockGenerate(question: string, contexts: readonly string[]): string {
  const q = new Set(tokenize(question).map(stem));
  let best = { s: '', score: 0 };
  for (const c of contexts)
    for (const sent of splitSentences(c)) {
      const t = tokenize(sent.text).map(stem);
      const score = t.filter((w) => q.has(w)).length / Math.sqrt(t.length || 1);
      if (score > best.score) best = { s: sent.text, score };
    }
  return best.score > 0 ? best.s : 'Não encontrei essa informação nos documentos.';
}

export function runRag(
  docs: readonly { id: string; text: string }[],
  query: string,
  cfg: RagConfig,
): RagTrace {
  const chunks = makeChunks(docs, cfg);
  const pool = cfg.reranker ? Math.max(cfg.topK * 3, 6) : cfg.topK;
  const retrieved = retrieve(chunks, query, cfg.retriever, pool);
  const reranked = cfg.reranker ? rerank(chunks, query, retrieved) : null;
  const finalIds = (reranked ?? retrieved).slice(0, cfg.topK).map((x) => x.id);
  const texts = finalIds.map((id) => chunks.find((c) => c.id === id)?.text ?? '');
  return {
    chunks,
    retrieved,
    reranked,
    finalIds,
    prompt: buildPrompt(query, texts),
    answer: mockGenerate(query, texts),
  };
}

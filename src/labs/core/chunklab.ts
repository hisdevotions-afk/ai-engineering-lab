import { chunkText, type Chunk, type ChunkStrategy } from './chunkers';
import { CHUNKING_TEXT, CHUNK_QUESTIONS, type ChunkQuestion } from './kb';
import { retrieve } from './rag';
import { approxTokens } from './text';

export interface ChunkEval {
  chunks: Chunk[];
  avgTokens: number;
  /** chunk mais bem colocado para a pergunta (recuperação híbrida) */
  top: Chunk | null;
  /** o chunk recuperado contém, inteira, a frase de que a resposta precisa? */
  contains: boolean;
}

export function evalChunking(
  strategy: ChunkStrategy,
  size: number,
  overlap: number,
  q: ChunkQuestion,
  text = CHUNKING_TEXT,
): ChunkEval {
  const chunks = chunkText(strategy, text, size, overlap);
  const ragChunks = chunks.map((c) => ({ id: String(c.index), docId: 'manual', text: c.text }));
  const best = retrieve(ragChunks, q.question, 'hybrid', 1)[0];
  const top = best ? (chunks[Number(best.id)] ?? null) : null;
  return {
    chunks,
    avgTokens: chunks.length
      ? Math.round(chunks.reduce((s, c) => s + approxTokens(c.text), 0) / chunks.length)
      : 0,
    top,
    contains: !!top && top.text.includes(q.mustContain),
  };
}

/** Quantas das perguntas de teste a configuração responde com o trecho certo. */
export function hitRate(
  strategy: ChunkStrategy,
  size: number,
  overlap: number,
): { hits: number; total: number } {
  const hits = CHUNK_QUESTIONS.filter(
    (q) => evalChunking(strategy, size, overlap, q).contains,
  ).length;
  return { hits, total: CHUNK_QUESTIONS.length };
}

export interface Segment {
  start: number;
  text: string;
  /** índices dos chunks que cobrem este trecho (≥2 = região de overlap) */
  covers: number[];
}
/** Quebra o texto em segmentos uniformes quanto à cobertura, para colorir. */
export function segments(text: string, chunks: readonly Chunk[]): Segment[] {
  const cuts = new Set<number>([0, text.length]);
  for (const c of chunks) {
    cuts.add(c.start);
    cuts.add(c.end);
  }
  const pts = [...cuts].sort((a, b) => a - b);
  const out: Segment[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    out.push({
      start: a,
      text: text.slice(a, b),
      covers: chunks.filter((c) => c.start <= a && c.end >= b).map((c) => c.index),
    });
  }
  return out;
}

import type { ChunkStrategy } from '../core/chunkers';
import type { Retriever } from '../core/rag';

/** Estado exposto pelo lab Construtor de RAG via onStateChange. */
export interface RagBuilderState {
  retriever: Retriever;
  reranker: boolean;
  topK: number;
  /** resposta atual (do gerador mock, ou do LLM quando o aluno pede) */
  answer: string;
  question: string;
  chunker: ChunkStrategy;
  chunkSize: number;
  /** ids dos chunks que foram parar no prompt, em ordem */
  contextIds: string[];
  /** o texto dos chunks do prompt contém a resposta esperada da pergunta pronta? (null para pergunta livre) */
  answerSupported: boolean | null;
}
export interface RagBuilderInitial {
  retriever?: Retriever;
  reranker?: boolean;
  topK?: number;
  question?: string;
  chunker?: ChunkStrategy;
  chunkSize?: number;
}

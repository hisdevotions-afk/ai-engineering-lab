import type { ChunkStrategy } from '../core/chunkers';

/** Estado exposto pelo lab Chunking via onStateChange. */
export interface ChunkingState {
  strategy: ChunkStrategy;
  /** tamanho máximo do chunk, em caracteres */
  size: number;
  /** caracteres repetidos do chunk anterior */
  overlap: number;
  /** quantos chunks foram gerados */
  chunks: number;
  /** o chunk mais bem colocado para a pergunta escolhida contém a frase-chave inteira? */
  retrievedChunkContains: boolean;
  /** id da pergunta de teste ('c1'…'c4') */
  questionId: string;
  /** quantas das 4 perguntas de teste esta configuração responde com o trecho certo */
  hits: number;
}
export interface ChunkingInitial {
  strategy?: ChunkStrategy;
  size?: number;
  overlap?: number;
  questionId?: string;
}

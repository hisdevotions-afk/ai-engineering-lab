/** Estado exposto pelo lab Embeddings via onStateChange (objeto JSON simples). */
export interface EmbeddingsState {
  /** frase atual (digitada ou pronta) */
  text: string;
  /** ids do corpus, do mais próximo ao mais distante (top 5) */
  nearest: string[];
  model: 'didatico' | 'real';
}
export interface EmbeddingsInitial {
  text?: string;
  model?: EmbeddingsState['model'];
}

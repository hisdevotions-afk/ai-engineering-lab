import { tokenize } from './text';

/**
 * precision@k = relevantes entre os k primeiros ÷ k. Devolver menos de k itens não "melhora" a
 * precisão: o que faltou conta como não relevante (definição usual de precision@k).
 */
export function precisionAtK(
  retrieved: readonly string[],
  relevant: readonly string[],
  k: number,
): number {
  if (k <= 0) return 0;
  return retrieved.slice(0, k).filter((id) => relevant.includes(id)).length / k;
}
/** Fração dos relevantes que apareceram nos k primeiros. */
export function recallAtK(
  retrieved: readonly string[],
  relevant: readonly string[],
  k: number,
): number {
  if (relevant.length === 0) return 0;
  const top = new Set(retrieved.slice(0, k));
  return relevant.filter((id) => top.has(id)).length / relevant.length;
}
export function reciprocalRank(retrieved: readonly string[], relevant: readonly string[]): number {
  const i = retrieved.findIndex((id) => relevant.includes(id));
  return i === -1 ? 0 : 1 / (i + 1);
}
/**
 * Fidelidade (proxy didático): fração das sentenças da resposta cujas palavras de conteúdo
 * aparecem (≥ 60%) no contexto recuperado. Não é um juiz de verdade — LLM-as-judge faz melhor.
 */
export function faithfulness(answer: string, context: string): number {
  const sentences = answer.split(/(?<=[.!?])\s+/).filter((s) => tokenize(s).length > 0);
  if (!sentences.length) return 0;
  const ctx = new Set(tokenize(context));
  const supported = sentences.filter((s) => {
    const t = tokenize(s);
    return t.filter((w) => ctx.has(w)).length / t.length >= 0.6;
  });
  return supported.length / sentences.length;
}
export const mean = (xs: readonly number[]): number =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;

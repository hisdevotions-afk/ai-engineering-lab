import type { ConceptId, MasteryState } from './types';

/** Parâmetros do BKT simplificado. */
export const BKT = { pInit: 0.2, pLearn: 0.15, pSlip: 0.1, pGuess: 0.25 } as const;
export const MASTERED = 0.8;
/** Acerto com confiança baixa vale "frágil": nunca passa deste teto. */
export const FRAGILE_CAP = 0.6;

/**
 * Confiança é a probabilidade (0–100) que o aluno dá para a própria resposta estar certa.
 * Paradas desiguais de propósito: a resolução fica no alto, onde 90 × 100 separa "sabe" de "domina".
 * 50 é cara ou coroa e é o padrão quando o aluno não marca nada.
 */
export const CONFIDENCE_STOPS = [0, 30, 50, 70, 90, 100] as const;
export const DEFAULT_CONFIDENCE = 50;
/** Erro com pelo menos esta confiança é concepção errada firme, não lacuna. */
export const FIRM = 90;

/** Escala antiga 1–5 → probabilidade (dados salvos antes da v2). */
export const fromLegacyConfidence = (c: number) => [0, 0, 30, 50, 90, 100][c] ?? DEFAULT_CONFIDENCE;

export const isMastered = (pKnown: number) => pKnown >= MASTERED;

/**
 * Confiança no nível do acaso (≤ 1/n numa questão de n alternativas) quer dizer que o aluno
 * desconfia da própria escolha: o acerto é chute, não evidência.
 */
export const isGuess = (confidence: number, chance: number) => confidence <= chance * 100;

/** Uma observação. `confidence` é 0–100; `chance` é 1/n nas de escolha, 0 nas livres. */
export function updateKnown(
  pKnown: number,
  correct: boolean,
  confidence = DEFAULT_CONFIDENCE,
  chance = 0,
): number {
  if (correct && isGuess(confidence, chance)) return pKnown;
  const { pLearn, pSlip, pGuess } = BKT;
  const posterior = correct
    ? (pKnown * (1 - pSlip)) / (pKnown * (1 - pSlip) + (1 - pKnown) * pGuess)
    : (pKnown * pSlip) / (pKnown * pSlip + (1 - pKnown) * (1 - pGuess));
  let next = posterior + (1 - posterior) * pLearn;
  // (nunca derruba quem já sabia mais: acerto não pode reduzir pKnown)
  if (correct && confidence < DEFAULT_CONFIDENCE)
    next = Math.min(next, Math.max(pKnown, FRAGILE_CAP));
  if (!correct && confidence >= FIRM) next = Math.min(next, posterior * 0.7);
  return Math.min(0.99, Math.max(0.01, next));
}

export function newMastery(conceptId: ConceptId, now: number): MasteryState {
  return {
    conceptId,
    pKnown: BKT.pInit,
    attempts: 0,
    lastSeen: now,
    nextReview: now,
  };
}

export function observe(
  m: MasteryState,
  correct: boolean,
  confidence: number,
  now: number,
): MasteryState {
  return {
    ...m,
    pKnown: updateKnown(m.pKnown, correct, confidence),
    attempts: m.attempts + 1,
    lastSeen: now,
  };
}

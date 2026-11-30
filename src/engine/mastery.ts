import type { ConceptId, MasteryState } from './types';

/** Parâmetros do BKT simplificado. */
export const BKT = { pInit: 0.2, pLearn: 0.15, pSlip: 0.1, pGuess: 0.25 } as const;
export const MASTERED = 0.8;
/** Acerto com confiança baixa vale "frágil": nunca passa deste teto. */
export const FRAGILE_CAP = 0.6;

export const isMastered = (pKnown: number) => pKnown >= MASTERED;

/** Uma observação. confidence é 1–5. */
export function updateKnown(pKnown: number, correct: boolean, confidence = 3): number {
  const { pLearn, pSlip, pGuess } = BKT;
  const posterior = correct
    ? (pKnown * (1 - pSlip)) / (pKnown * (1 - pSlip) + (1 - pKnown) * pGuess)
    : (pKnown * pSlip) / (pKnown * pSlip + (1 - pKnown) * (1 - pGuess));
  let next = posterior + (1 - posterior) * pLearn;
  // (nunca derruba quem já sabia mais: acerto não pode reduzir pKnown)
  if (correct && confidence <= 2) next = Math.min(next, Math.max(pKnown, FRAGILE_CAP));
  // erro com muita confiança indica concepção errada firme: puxa para baixo
  if (!correct && confidence >= 4) next = Math.min(next, posterior * 0.7);
  return Math.min(0.99, Math.max(0.01, next));
}

export function newMastery(conceptId: ConceptId, now: number): MasteryState {
  return {
    conceptId,
    pKnown: BKT.pInit,
    attempts: 0,
    lastSeen: now,
    nextReview: now,
    reviewStage: 0,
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

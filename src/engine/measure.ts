import { getConcept, prerequisiteClosure, type Curriculum } from './curriculum';
import { MASTERED, updateKnown } from './mastery';
import type { ConceptId, DiagnosticItem } from './types';

export interface Outcome {
  correct: boolean;
  /** 1–5 */
  confidence: number;
}

export interface MeasureState {
  goal: ConceptId;
  queue: ConceptId[];
  current?: { conceptId: ConceptId; outcomes: Outcome[]; p: number };
  /** pKnown estimado dos conceitos já avaliados ou inferidos. */
  pKnown: Partial<Record<ConceptId, number>>;
  assessed: ConceptId[];
}

const INFERRED = 0.85;
const GAP = 0.5;

/** Começa pelos pré-requisitos diretos do objetivo; desce na DAG quando o aluno erra. */
export function startMeasure(
  cur: Curriculum,
  goal: ConceptId,
  prior: Partial<Record<ConceptId, number>> = {},
): MeasureState {
  const queue = [...getConcept(cur, goal).prerequisites].filter((c) => (prior[c] ?? 0) < MASTERED);
  return { goal, queue, pKnown: { ...prior }, assessed: [] };
}

export function nextItem(
  cur: Curriculum,
  s: MeasureState,
): { conceptId: ConceptId; item: DiagnosticItem } | null {
  const conceptId = s.current?.conceptId ?? s.queue[0];
  if (!conceptId) return null;
  const items = getConcept(cur, conceptId).diagnostic;
  const item = items[s.current?.outcomes.length ?? 0];
  return item ? { conceptId, item } : null;
}

/** Decide se já dá para fechar o conceito: 2 respostas concordantes ou esgotou os itens. */
function concluded(outcomes: Outcome[], total: number): boolean {
  if (outcomes.length >= total) return true;
  if (outcomes.length >= 2) {
    const [a, b] = outcomes.slice(-2) as [Outcome, Outcome];
    return a.correct === b.correct;
  }
  return false;
}

export function submitAnswer(cur: Curriculum, s: MeasureState, o: Outcome): MeasureState {
  const conceptId = s.current?.conceptId ?? s.queue[0];
  if (!conceptId) return s;
  const concept = getConcept(cur, conceptId);
  const prev = s.current ?? { conceptId, outcomes: [], p: s.pKnown[conceptId] ?? 0.2 };
  const cleanQueue = s.queue.filter((c) => c !== conceptId);
  const outcomes = [...prev.outcomes, o];
  const p = updateKnown(prev.p, o.correct, o.confidence);
  if (!concluded(outcomes, concept.diagnostic.length)) {
    return { ...s, queue: s.queue, current: { conceptId, outcomes, p } };
  }
  const pKnown: Partial<Record<ConceptId, number>> = { ...s.pKnown, [conceptId]: p };
  let queue = cleanQueue;
  if (p >= MASTERED) {
    // domínio confiante implica os pré-requisitos
    for (const q of prerequisiteClosure(cur, conceptId)) {
      pKnown[q] = Math.max(pKnown[q] ?? 0, INFERRED);
    }
    queue = queue.filter((c) => (pKnown[c] ?? 0) < MASTERED);
  } else if (p < GAP) {
    // lacuna: desce para os pré-requisitos ainda não avaliados
    const down = concept.prerequisites.filter(
      (c) => (pKnown[c] ?? 0) < MASTERED && !s.assessed.includes(c) && !queue.includes(c),
    );
    queue = [...down, ...queue];
  }
  return { ...s, queue, current: undefined, pKnown, assessed: [...s.assessed, conceptId] };
}

export const isMeasureDone = (cur: Curriculum, s: MeasureState) => nextItem(cur, s) === null;

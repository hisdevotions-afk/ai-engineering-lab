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
  /** `served`: ids já feitos, na ordem; ausente em estados salvos antes da busca por nível. */
  current?: { conceptId: ConceptId; outcomes: Outcome[]; p: number; served?: string[] };
  /** pKnown estimado dos conceitos já avaliados ou inferidos. */
  pKnown: Partial<Record<ConceptId, number>>;
  assessed: ConceptId[];
}

const INFERRED = 0.85;
const GAP = 0.5;

const hasItems = (cur: Curriculum, id: ConceptId) => getConcept(cur, id).diagnostic.length > 0;

/** Conceitos sem itens de diagnóstico não podem encerrar a medição: são pulados. */
function withoutEmpty(cur: Curriculum, queue: ConceptId[]): ConceptId[] {
  return queue.filter((c) => hasItems(cur, c));
}

/** Sem mais pré-requisitos a medir, mede o próprio objetivo. */
function ensureGoal(cur: Curriculum, s: MeasureState): MeasureState {
  if (s.queue.length > 0 || s.current) return s;
  if (s.assessed.includes(s.goal) || (s.pKnown[s.goal] ?? 0) >= MASTERED) return s;
  if (!hasItems(cur, s.goal)) return s;
  const prereqsOk = getConcept(cur, s.goal).prerequisites.every(
    (p) => (s.pKnown[p] ?? 0) >= MASTERED,
  );
  return prereqsOk ? { ...s, queue: [s.goal] } : s;
}

/** Começa pelos pré-requisitos diretos do objetivo; desce na DAG quando o aluno erra. */
export function startMeasure(
  cur: Curriculum,
  goal: ConceptId,
  prior: Partial<Record<ConceptId, number>> = {},
): MeasureState {
  const queue = withoutEmpty(
    cur,
    getConcept(cur, goal).prerequisites.filter((c) => (prior[c] ?? 0) < MASTERED),
  );
  return ensureGoal(cur, { goal, queue, pKnown: { ...prior }, assessed: [] });
}

const levelOf = (i: DiagnosticItem) => i.level ?? 2;

/**
 * Busca binária pelo limite do aluno dentro do conceito: começa pelo item mais difícil;
 * acerto sobe (mais difícil que resta), erro desce (mais fácil que resta). Empate: ordem de autoria.
 */
function pickItem(items: DiagnosticItem[], served: string[], lastCorrect?: boolean) {
  return items
    .filter((i) => !served.includes(i.id))
    .reduce<DiagnosticItem | undefined>((best, i) => {
      if (!best) return i;
      const better =
        lastCorrect === false ? levelOf(i) < levelOf(best) : levelOf(i) > levelOf(best);
      return better ? i : best;
    }, undefined);
}

export function nextItem(
  cur: Curriculum,
  s: MeasureState,
): { conceptId: ConceptId; item: DiagnosticItem } | null {
  const conceptId = s.current?.conceptId ?? s.queue.find((c) => hasItems(cur, c));
  if (!conceptId) return null;
  const items = getConcept(cur, conceptId).diagnostic;
  const outcomes = s.current?.outcomes ?? [];
  const served = s.current?.served ?? items.slice(0, outcomes.length).map((i) => i.id);
  const item = pickItem(items, served, outcomes.at(-1)?.correct);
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
  const next = nextItem(cur, s);
  if (!next) return s;
  const conceptId = next.conceptId;
  const concept = getConcept(cur, conceptId);
  const prev = s.current ?? { conceptId, outcomes: [], p: s.pKnown[conceptId] ?? 0.2 };
  const served = [
    ...(prev.served ?? concept.diagnostic.slice(0, prev.outcomes.length).map((i) => i.id)),
    next.item.id,
  ];
  const cleanQueue = withoutEmpty(
    cur,
    s.queue.filter((c) => c !== conceptId),
  );
  const outcomes = [...prev.outcomes, o];
  const pRaw = updateKnown(prev.p, o.correct, o.confidence);
  if (!concluded(outcomes, concept.diagnostic.length)) {
    return {
      ...s,
      queue: withoutEmpty(cur, s.queue),
      current: { conceptId, outcomes, p: pRaw, served },
    };
  }
  // Domínio no diagnóstico exige 2+ acertos com confiança ≥ 3 e nenhum erro: o BKT credita
  // aprendizado a cada resposta, e errado→certo→certo chegava a 0,83 sem o aluno saber o conceito.
  const solid =
    outcomes.every((x) => x.correct) && outcomes.filter((x) => x.confidence >= 3).length >= 2;
  const p = pRaw >= MASTERED && !solid ? MASTERED - 0.01 : pRaw;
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
  return ensureGoal(cur, {
    ...s,
    queue: withoutEmpty(cur, queue),
    current: undefined,
    pKnown,
    assessed: [...s.assessed, conceptId],
  });
}

export const isMeasureDone = (cur: Curriculum, s: MeasureState) => nextItem(cur, s) === null;

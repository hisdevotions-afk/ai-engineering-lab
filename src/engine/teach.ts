import { isPassing } from './evaluate';
import type { Concept, Evaluation, LessonStep } from './types';

/** Estado da lição: predict → explain → check (+ lab). Imutável. */
export interface LessonState {
  conceptId: Concept['id'];
  index: number;
  /** A previsão do passo atual já foi dada e o `reveal` está visível. */
  revealed: boolean;
  /** O passo atual (check/lab) já foi aprovado. */
  passed: boolean;
  /** Falhas acumuladas; troca o ângulo da explicação. */
  failures: number;
  predictions: { index: number; answer: string }[];
  checks: { index: number; answer: string; evaluation: Evaluation }[];
  /** Passos de verificação/lab pulados pelo aluno: a lição termina, mas sem domínio pleno. */
  skipped?: number;
  /**
   * O que o aluno pensou enquanto lia cada explicação, nas palavras dele. Separado do raciocínio
   * sobre a pergunta: é o que mostra como ele leu, onde estranhou, o que ligou a quê.
   */
  readings?: { index: number; text: string }[];
}

export type LessonEvent =
  | { type: 'predict'; answer: string }
  | { type: 'check'; answer: string; evaluation: Evaluation; passed: boolean }
  | { type: 'lab'; ok: boolean }
  | { type: 'continue'; reading?: string }
  | { type: 'skip' };

export function startLesson(concept: Concept): LessonState {
  if (concept.lesson[0]?.kind !== 'predict') {
    throw new Error(`A lição de ${concept.id} deve começar com predict`);
  }
  return {
    conceptId: concept.id,
    index: 0,
    revealed: false,
    passed: false,
    failures: 0,
    predictions: [],
    checks: [],
  };
}

export const currentStep = (concept: Concept, s: LessonState): LessonStep | undefined =>
  concept.lesson[s.index];
export const isLessonDone = (concept: Concept, s: LessonState) => s.index >= concept.lesson.length;

export function canContinue(concept: Concept, s: LessonState): boolean {
  const step = currentStep(concept, s);
  if (!step) return false;
  if (step.kind === 'predict') return s.revealed;
  if (step.kind === 'check' || step.kind === 'lab') return s.passed;
  return true;
}

/** Lab pode ser pulado sempre; verificação só depois de uma tentativa errada (nunca trava o aluno). */
export function canSkip(concept: Concept, s: LessonState): boolean {
  const step = currentStep(concept, s);
  if (!step || s.passed) return false;
  if (step.kind === 'lab') return true;
  return step.kind === 'check' && s.checks.some((c) => c.index === s.index);
}

/** Uma tentativa só pertence à verificação atual ou à explicação retomada por ela. */
export function lessonFeedback(concept: Concept, state: LessonState) {
  const last = state.checks.at(-1);
  if (!last) return undefined;
  if (state.index === last.index) return last;
  if (
    state.index < last.index &&
    !isPassing(last.evaluation) &&
    concept.lesson[state.index]?.kind === 'explain'
  )
    return last;
  return undefined;
}

/** Texto do passo explain, com ângulo alternativo depois de uma falha. */
export function explainText(
  step: Extract<LessonStep, { kind: 'explain' }>,
  s: LessonState,
): string {
  return s.checks.some((check) => check.index > s.index && !isPassing(check.evaluation)) &&
    step.altMarkdown
    ? step.altMarkdown
    : step.markdown;
}

export function step(concept: Concept, s: LessonState, e: LessonEvent): LessonState {
  const cur = currentStep(concept, s);
  if (!cur) return s;
  switch (e.type) {
    case 'predict':
      if (cur.kind !== 'predict') return s;
      return {
        ...s,
        revealed: true,
        predictions: [...s.predictions, { index: s.index, answer: e.answer }],
      };
    case 'check': {
      if (cur.kind !== 'check' || s.passed) return s;
      const checks = [...s.checks, { index: s.index, answer: e.answer, evaluation: e.evaluation }];
      // acerto zera as falhas seguidas: o próximo explain volta ao ângulo principal
      if (e.passed) return { ...s, passed: true, failures: 0, checks };
      // falhou: volta ao último explain antes deste check, mas nunca para trás de um check ou lab
      // já aprovado (refazer o que passou é atrito, não aprendizado). Sem explain no caminho, fica aqui.
      let back = s.index - 1;
      while (back >= 0 && concept.lesson[back]?.kind !== 'explain') {
        const k = concept.lesson[back]?.kind;
        if (k === 'check' || k === 'lab')
          return { ...s, passed: false, failures: s.failures + 1, checks };
        back--;
      }
      return {
        ...s,
        index: back >= 0 ? back : s.index,
        revealed: false,
        passed: false,
        failures: s.failures + 1,
        checks,
      };
    }
    case 'lab':
      if (cur.kind !== 'lab') return s;
      return e.ok ? { ...s, passed: true } : s;
    case 'skip':
      if (!canSkip(concept, s)) return s;
      return {
        ...s,
        index: s.index + 1,
        revealed: false,
        passed: false,
        failures: 0,
        skipped: (s.skipped ?? 0) + 1,
      };
    case 'continue': {
      if (!canContinue(concept, s)) return s;
      const text = cur.kind === 'explain' ? e.reading?.trim() : undefined;
      const readings = text ? [...(s.readings ?? []), { index: s.index, text }] : s.readings;
      return { ...s, index: s.index + 1, revealed: false, passed: false, readings };
    }
  }
}

/**
 * O que o aluno pensou lendo as explicações que levam à verificação em `checkIndex`: as do trecho
 * desde a verificação anterior. Uma explicação relida depois de um erro vale pela anotação mais nova.
 */
export function readingsBefore(concept: Concept, s: LessonState, checkIndex: number): string[] {
  let from = checkIndex - 1;
  while (from > 0 && concept.lesson[from - 1]?.kind !== 'check') from--;
  const latest = new Map<number, string>();
  for (const r of s.readings ?? [])
    if (r.index >= from && r.index < checkIndex) latest.set(r.index, r.text);
  return [...latest.entries()].sort((a, b) => a[0] - b[0]).map(([, t]) => t);
}

/** Duas falhas seguidas na mesma verificação sugerem uma lacuna nos pré-requisitos. */
export const gapSuspected = (s: LessonState) => {
  const latest = s.checks.at(-1);
  if (!latest || isPassing(latest.evaluation)) return false;
  return (
    s.checks.filter((attempt) => attempt.index === latest.index && !isPassing(attempt.evaluation))
      .length === 2
  );
};

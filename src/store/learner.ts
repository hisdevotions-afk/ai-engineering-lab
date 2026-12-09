import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getCurriculum } from '@/content/registry';
import { getConcept } from '@/engine/curriculum';
import { isPassing } from '@/engine/evaluate';
import {
  addClaim,
  ensureConcept,
  emptyGraph,
  excerpt,
  learnConcept,
  type KnowledgeGraph,
  type Learned,
} from '@/engine/knowledge';
import { fromLegacyConfidence, newMastery, observe } from '@/engine/mastery';
import {
  type Finding,
  startMeasure,
  submitAnswer,
  isMeasureDone,
  type MeasureState,
  type Outcome,
} from '@/engine/measure';
import { acceptPlan, makePlan, revealGap } from '@/engine/plan';
import { pickPractice, practiceCredit, retestFor, scheduleReview } from '@/engine/practice';
import {
  gapSuspected,
  isLessonDone,
  startLesson,
  step,
  type LessonEvent,
  type LessonState,
} from '@/engine/teach';
import type { ConceptId, Evaluation, MasteryState, Plan } from '@/engine/types';
import { storage } from './storage';

/** v2: confiança passou de 1–5 para probabilidade 0–100. */
export const LEARNER_VERSION = 2;

export interface PracticeRef {
  conceptId: ConceptId;
  practiceId: string;
  /** Reteste, no fim da rodada, de um problema que falhou ou saiu com dica. */
  retest?: boolean;
}

/** `hintsUsed`: dicas abertas antes de responder; pesam no crédito (ver practiceCredit). */
type PracticeResult = { ref: PracticeRef; index: number; hintsUsed?: number } & (
  | { kind: 'question'; answer: string; confidence: number; evaluation: Evaluation }
  /** `skipped`: o aluno desistiu do lab; conta como erro e gera reteste. */
  | { kind: 'lab'; skipped?: boolean }
);

interface Data {
  sessionId: string;
  goal?: ConceptId;
  measure?: MeasureState;
  mastery: Record<string, MasteryState>;
  /** O que o diagnóstico mostrou por conceito (piso, teto, concepções erradas, inferido). */
  findings: Record<string, Finding>;
  plan?: Plan;
  lessons: Record<string, LessonState>;
  completed: string[];
  seenPractice: string[];
  practiceSet: PracticeRef[];
  practiceIndex: number;
  practiceResult?: PracticeResult;
  graph: KnowledgeGraph;
  notice?: string;
}

interface Actions {
  chooseGoal: (goal: ConceptId) => void;
  answerMeasure: (o: Outcome) => void;
  finishMeasure: () => void;
  accept: () => void;
  beginLesson: (id: ConceptId) => void;
  lessonEvent: (id: ConceptId, e: LessonEvent) => void;
  drawPractice: (options?: { count?: number; focus?: ConceptId; onlyDue?: boolean }) => void;
  claim: (r: { conceptId: ConceptId; label: string; reasoning?: string }) => void;
  savePracticeResult: (result: PracticeResult) => void;
  answerPractice: () => void;
  dismissNotice: () => void;
  reset: () => void;
}

export type LearnerState = Data & Actions;

const newSession = () =>
  globalThis.crypto?.randomUUID?.() ??
  `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const fresh = (): Data => ({
  sessionId: newSession(),
  mastery: {},
  findings: {},
  lessons: {},
  completed: [],
  seenPractice: [],
  practiceSet: [],
  practiceIndex: 0,
  practiceResult: undefined,
  graph: emptyGraph(),
});

export const knownOf = (mastery: Record<string, MasteryState>) =>
  Object.fromEntries(Object.entries(mastery).map(([k, v]) => [k, v.pKnown])) as Partial<
    Record<ConceptId, number>
  >;

function withMastery(
  mastery: Record<string, MasteryState>,
  id: ConceptId,
  f: (m: MasteryState) => MasteryState,
  now: number,
) {
  return { ...mastery, [id]: f(mastery[id] ?? newMastery(id, now)) };
}

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const known = (id: unknown): id is ConceptId =>
  typeof id === 'string' && getCurriculum().byId.has(id as ConceptId);

const isTextList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
const isEvaluation = (value: unknown): value is Evaluation =>
  isRecord(value) &&
  typeof value.score === 'number' &&
  value.score >= 0 &&
  value.score <= 1 &&
  isTextList(value.met) &&
  isTextList(value.missed) &&
  typeof value.feedback === 'string' &&
  (value.source === 'llm' || value.source === 'rubric' || value.source === 'self') &&
  (value.misconception === undefined || typeof value.misconception === 'string') &&
  (value.approximate === undefined || typeof value.approximate === 'boolean') &&
  (value.judgeFailed === undefined || typeof value.judgeFailed === 'boolean');

function readPracticeResult(
  raw: unknown,
  ref: PracticeRef | undefined,
  index: number,
): PracticeResult | undefined {
  if (
    !ref ||
    !isRecord(raw) ||
    !isRecord(raw.ref) ||
    raw.index !== index ||
    raw.ref.conceptId !== ref.conceptId ||
    raw.ref.practiceId !== ref.practiceId
  )
    return;
  const item = getConcept(getCurriculum(), ref.conceptId).practice.find(
    (practice) => practice.id === ref.practiceId,
  )?.item;
  const hintsUsed =
    typeof raw.hintsUsed === 'number' && Number.isInteger(raw.hintsUsed) && raw.hintsUsed > 0
      ? { hintsUsed: raw.hintsUsed }
      : {};
  if (raw.kind === 'lab' && item?.kind === 'lab')
    return {
      kind: 'lab',
      ref,
      index,
      ...hintsUsed,
      ...(raw.skipped === true ? { skipped: true } : {}),
    };
  if (
    raw.kind === 'question' &&
    item &&
    item.kind !== 'lab' &&
    typeof raw.answer === 'string' &&
    typeof raw.confidence === 'number' &&
    Number.isInteger(raw.confidence) &&
    raw.confidence >= 0 &&
    raw.confidence <= 100 &&
    isEvaluation(raw.evaluation)
  ) {
    return {
      kind: 'question',
      ref,
      index,
      answer: raw.answer,
      confidence: raw.confidence,
      evaluation: raw.evaluation,
      ...hintsUsed,
    };
  }
}

/**
 * Valida o que veio do localStorage contra o currículo atual. Conteúdo renomeado, removido ou
 * lição que mudou de tamanho não podem derrubar a tela (as páginas fazem `byId.get(id)!`).
 */
export function sanitizeLearner(raw: unknown): Data {
  const base = fresh();
  if (!isRecord(raw)) return base;
  const p = raw as Partial<Data> & Record<string, unknown>;

  const mastery: Record<string, MasteryState> = {};
  if (isRecord(p.mastery))
    for (const [k, v] of Object.entries(p.mastery)) {
      if (!known(k) || !isRecord(v) || typeof v.pKnown !== 'number' || !Number.isFinite(v.pKnown))
        continue;
      mastery[k] = { ...newMastery(k, 0), ...(v as unknown as MasteryState), conceptId: k };
    }

  const findings: Record<string, Finding> = {};
  if (isRecord(p.findings))
    for (const [k, v] of Object.entries(p.findings))
      if (known(k) && isRecord(v) && Array.isArray(v.misconceptions))
        findings[k] = v as unknown as Finding;

  const lessons: Record<string, LessonState> = {};
  if (isRecord(p.lessons))
    for (const [k, v] of Object.entries(p.lessons)) {
      if (!known(k) || !isRecord(v) || !Number.isInteger(v.index)) continue;
      const total = getConcept(getCurriculum(), k).lesson.length;
      if ((v.index as number) < 0 || (v.index as number) > total) continue;
      lessons[k] = {
        ...(v as unknown as LessonState),
        conceptId: k,
        predictions: Array.isArray(v.predictions)
          ? (v.predictions as LessonState['predictions'])
          : [],
        checks: Array.isArray(v.checks)
          ? v.checks.filter(
              (entry: unknown): entry is LessonState['checks'][number] =>
                isRecord(entry) &&
                typeof entry.index === 'number' &&
                Number.isInteger(entry.index) &&
                entry.index >= 0 &&
                entry.index < total &&
                typeof entry.answer === 'string' &&
                isEvaluation(entry.evaluation),
            )
          : [],
      };
    }

  const goal = known(p.goal) ? p.goal : undefined;
  const plan =
    goal &&
    isRecord(p.plan) &&
    p.plan.goal === goal &&
    Array.isArray(p.plan.steps) &&
    p.plan.steps.every(known)
      ? {
          ...(p.plan as unknown as Plan),
          rationale: isRecord(p.plan.rationale) ? p.plan.rationale : {},
        }
      : undefined;
  const m = p.measure;
  const measure =
    goal &&
    isRecord(m) &&
    m.goal === goal &&
    Array.isArray(m.queue) &&
    m.queue.every(known) &&
    Array.isArray(m.assessed) &&
    m.assessed.every(known) &&
    isRecord(m.pKnown) &&
    (m.current === undefined || (isRecord(m.current) && known(m.current.conceptId)))
      ? (m as unknown as MeasureState)
      : undefined;

  const strings = (x: unknown) =>
    Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string') : [];
  const practiceSet = (Array.isArray(p.practiceSet) ? p.practiceSet : []).filter(
    (r): r is PracticeRef =>
      isRecord(r) &&
      known(r.conceptId) &&
      typeof r.practiceId === 'string' &&
      getConcept(getCurriculum(), r.conceptId).practice.some((x) => x.id === r.practiceId),
  );

  const practiceIndex =
    typeof p.practiceIndex === 'number' &&
    Number.isFinite(p.practiceIndex) &&
    p.practiceIndex >= 0 &&
    practiceSet.length
      ? Math.min(Math.floor(p.practiceIndex), practiceSet.length)
      : 0;
  const practiceResult = readPracticeResult(
    p.practiceResult,
    practiceSet[practiceIndex],
    practiceIndex,
  );

  const g: Record<string, unknown> = isRecord(p.graph) ? p.graph : {};
  const nodes = (Array.isArray(g.nodes) ? g.nodes : []).filter(
    (n): n is KnowledgeGraph['nodes'][number] =>
      isRecord(n) &&
      typeof n.id === 'string' &&
      typeof n.label === 'string' &&
      (n.conceptId === undefined || known(n.conceptId)),
  );
  const ids = new Set(nodes.map((n) => n.id));
  const edges = (Array.isArray(g.edges) ? g.edges : []).filter(
    (e): e is KnowledgeGraph['edges'][number] =>
      isRecord(e) &&
      typeof e.from === 'string' &&
      typeof e.to === 'string' &&
      ids.has(e.from) &&
      ids.has(e.to),
  );

  const completed = strings(p.completed).filter(known);
  const ideas = new Set(
    getCurriculum().concepts.flatMap((c) => (c.propositions ?? []).map((x) => x.id)),
  );
  // grafo salvo antes das ideias: deriva das lições já concluídas
  const learned = Array.isArray(g.learned)
    ? g.learned.filter(
        (l): l is Learned =>
          isRecord(l) && typeof l.id === 'string' && ideas.has(l.id) && known(l.conceptId),
      )
    : completed.reduce((acc, id) => learnConcept(acc, getCurriculum(), id, '', 0), {
        nodes: [],
        edges: [],
        learned: [],
      } as KnowledgeGraph).learned;

  return {
    sessionId: typeof p.sessionId === 'string' && p.sessionId ? p.sessionId : base.sessionId,
    goal,
    measure,
    mastery,
    findings,
    plan,
    lessons,
    completed,
    seenPractice: strings(p.seenPractice),
    practiceSet,
    practiceIndex,
    practiceResult,
    graph: { nodes, edges, learned },
    notice: typeof p.notice === 'string' ? p.notice : undefined,
  };
}

export function migrateLearner(persisted: unknown, version: number): Data {
  if (version < 1) return fresh();
  if (version < 2 && isRecord(persisted)) {
    const m = persisted.measure;
    if (isRecord(m) && isRecord(m.current) && Array.isArray(m.current.outcomes))
      m.current.outcomes = m.current.outcomes.map((o: unknown) =>
        isRecord(o) && typeof o.confidence === 'number'
          ? { ...o, confidence: fromLegacyConfidence(o.confidence) }
          : o,
      );
    const r = persisted.practiceResult;
    if (isRecord(r) && typeof r.confidence === 'number')
      r.confidence = fromLegacyConfidence(r.confidence);
  }
  return sanitizeLearner(persisted);
}

export const useLearner = create<LearnerState>()(
  persist(
    (set) => {
      /** Fecha o diagnóstico: grava domínio estimado e gera o plano. */
      const finalize = (s: Data, m: MeasureState): Partial<Data> => {
        const now = Date.now();
        let mastery = { ...s.mastery };
        for (const [id, p] of Object.entries(m.pKnown) as [ConceptId, number][]) {
          const measured = m.assessed.includes(id);
          mastery = withMastery(
            mastery,
            id,
            (x) => ({ ...x, pKnown: p, attempts: x.attempts + (measured ? 1 : 0), lastSeen: now }),
            now,
          );
        }
        const findings = { ...s.findings, ...(m.findings as Record<string, Finding>) };
        const plan = makePlan(getCurriculum(), m.goal, knownOf(mastery), findings);
        let graph = s.graph;
        for (const id of [...plan.steps, m.goal])
          graph = ensureConcept(graph, getCurriculum(), id, s.sessionId, now);
        return { measure: undefined, mastery, findings, plan, graph };
      };

      return {
        ...fresh(),
        chooseGoal: (goal) =>
          set((s) => ({
            goal,
            plan: undefined,
            measure: startMeasure(getCurriculum(), goal, knownOf(s.mastery)),
          })),
        answerMeasure: (o) =>
          set((s) => {
            if (!s.measure) return s;
            const next = submitAnswer(getCurriculum(), s.measure, o);
            return isMeasureDone(getCurriculum(), next) ? finalize(s, next) : { measure: next };
          }),
        finishMeasure: () => set((s) => (s.measure ? finalize(s, s.measure) : s)),
        accept: () => set((s) => (s.plan ? { plan: acceptPlan(s.plan, Date.now()) } : s)),
        beginLesson: (id) =>
          set((s) =>
            s.lessons[id]
              ? s
              : { lessons: { ...s.lessons, [id]: startLesson(getConcept(getCurriculum(), id)) } },
          ),
        lessonEvent: (id, e) =>
          set((s) => {
            const concept = getConcept(getCurriculum(), id);
            const prev = s.lessons[id] ?? startLesson(concept);
            const next = step(concept, prev, e);
            const out: Partial<Data> = { lessons: { ...s.lessons, [id]: next } };
            const now = Date.now();

            // lacuna revelada: recalcula o plano
            if (e.type === 'check' && !e.passed && gapSuspected(next) && s.plan) {
              const known = knownOf(s.mastery);
              // duas falhas contradizem até um domínio inferido: o pré-requisito mais fraco é a suspeita
              const gap = [...concept.prerequisites].sort(
                (a, b) => (known[a] ?? 0) - (known[b] ?? 0),
              )[0];
              if (gap) {
                out.plan = revealGap(getCurriculum(), s.plan, known, gap, s.findings);
                if (s.findings[gap]?.inferred)
                  out.findings = { ...s.findings, [gap]: { ...s.findings[gap]!, inferred: false } };
                out.mastery = withMastery(
                  s.mastery,
                  gap,
                  (m) => ({ ...m, pKnown: Math.min(m.pKnown, 0.3) }),
                  now,
                );
                out.notice = `Encontrei uma lacuna em “${getConcept(getCurriculum(), gap).title}” e coloquei esse tema antes no seu plano.`;
              }
            }

            // lição concluída: domínio, revisão espaçada e afirmações no grafo
            if (
              (e.type === 'continue' || e.type === 'skip') &&
              isLessonDone(concept, next) &&
              !s.completed.includes(id)
            ) {
              // sem erro e sem pulo: domínio firme; com pulo, a revisão volta em 1 dia
              const ok = !next.skipped;
              const clean = ok && next.checks.every((c) => isPassing(c.evaluation));
              const mastery = withMastery(
                s.mastery,
                id,
                (m) => {
                  const o = observe(m, ok, clean ? 90 : 50, now);
                  return scheduleReview(
                    { ...o, pKnown: Math.min(0.99, o.pKnown + (clean ? 0.1 : 0)) },
                    ok,
                    now,
                  );
                },
                now,
              );
              let graph = learnConcept(
                ensureConcept(s.graph, getCurriculum(), id, s.sessionId, now),
                getCurriculum(),
                id,
                s.sessionId,
                now,
              );
              for (const c of next.checks.filter((x) => isPassing(x.evaluation))) {
                graph = addClaim(graph, getCurriculum(), {
                  conceptId: id,
                  label: excerpt(c.answer),
                  reasoning: c.evaluation.feedback,
                  kind: 'supports',
                  sessionId: s.sessionId,
                  now,
                });
              }
              out.mastery = mastery;
              out.graph = graph;
              out.completed = [...s.completed, id];
              if (s.plan)
                out.plan = {
                  ...makePlan(getCurriculum(), s.plan.goal, knownOf(mastery), s.findings),
                  acceptedAt: s.plan.acceptedAt,
                };
            }
            return out;
          }),
        drawPractice: ({ count = 4, focus, onlyDue } = {}) =>
          set((s) => {
            const studied = Object.fromEntries(
              Object.entries(s.mastery).filter(
                ([k, m]) => m.attempts > 0 && (!focus || k === focus),
              ),
            );
            const picks = pickPractice(getCurriculum(), studied, {
              now: Date.now(),
              count,
              onlyDue,
              seen: s.seenPractice,
              seed: Date.now(),
            });
            return {
              practiceSet: picks.map((p) => ({
                conceptId: p.conceptId,
                practiceId: p.practice.id,
              })),
              practiceIndex: 0,
              practiceResult: undefined,
            };
          }),
        claim: ({ conceptId, label, reasoning }) =>
          set((s) => ({
            graph: addClaim(s.graph, getCurriculum(), {
              conceptId,
              label: excerpt(label),
              reasoning,
              kind: 'applies',
              sessionId: s.sessionId,
              now: Date.now(),
            }),
          })),
        savePracticeResult: (result) =>
          set((s) => {
            if (s.practiceResult) return s;
            const practiceResult = readPracticeResult(
              result,
              s.practiceSet[s.practiceIndex],
              s.practiceIndex,
            );
            return practiceResult ? { practiceResult } : s;
          }),
        answerPractice: () =>
          set((s) => {
            if (!s.practiceResult) return s;
            const result = s.practiceResult;
            const { ref } = result;
            const correct = result.kind === 'lab' ? !result.skipped : isPassing(result.evaluation);
            const confidence =
              result.kind === 'lab' ? (result.skipped ? 0 : 90) : result.confidence;
            const hintsUsed = result.hintsUsed ?? 0;
            const item = getConcept(getCurriculum(), ref.conceptId).practice.find(
              (practice) => practice.id === ref.practiceId,
            )?.item;
            const claim =
              result.kind === 'question'
                ? result.answer
                : item?.kind === 'lab'
                  ? item.task.insight
                  : undefined;
            const reasoning =
              result.kind === 'lab'
                ? result.skipped
                  ? undefined
                  : 'Demonstrado no laboratório.'
                : result.evaluation.feedback;
            const now = Date.now();
            const credit = practiceCredit(correct, confidence, hintsUsed);
            const mastery = withMastery(
              s.mastery,
              ref.conceptId,
              (m) =>
                scheduleReview(observe(m, correct, credit.confidence, now), credit.success, now),
              now,
            );
            // nada que falhou termina a rodada sem reteste, e o reteste é em outro problema
            const retestId =
              credit.success || ref.retest
                ? undefined
                : retestFor(
                    getCurriculum(),
                    ref.conceptId,
                    ref.practiceId,
                    s.practiceSet.map((r) => r.practiceId),
                  );
            const practiceSet = retestId
              ? [...s.practiceSet, { conceptId: ref.conceptId, practiceId: retestId, retest: true }]
              : s.practiceSet;
            const graph =
              claim && correct
                ? addClaim(s.graph, getCurriculum(), {
                    conceptId: ref.conceptId,
                    label: excerpt(claim),
                    reasoning,
                    kind: 'applies',
                    sessionId: s.sessionId,
                    now,
                  })
                : s.graph;
            return {
              mastery,
              graph,
              practiceSet,
              seenPractice: s.seenPractice.includes(ref.practiceId)
                ? s.seenPractice
                : [...s.seenPractice, ref.practiceId],
              practiceIndex: s.practiceIndex + 1,
              practiceResult: undefined,
            };
          }),
        dismissNotice: () => set({ notice: undefined }),
        reset: () => set(fresh()),
      };
    },
    {
      name: 'ael-learner',
      version: LEARNER_VERSION,
      storage,
      partialize: (s): Data => ({
        sessionId: s.sessionId,
        goal: s.goal,
        measure: s.measure,
        mastery: s.mastery,
        findings: s.findings,
        plan: s.plan,
        lessons: s.lessons,
        completed: s.completed,
        seenPractice: s.seenPractice,
        practiceSet: s.practiceSet,
        practiceIndex: s.practiceIndex,
        practiceResult: s.practiceResult,
        graph: s.graph,
        notice: s.notice,
      }),
      migrate: (p, v) => migrateLearner(p, v) as LearnerState,
      // vale também quando a versão não muda: o currículo pode ter mudado entre dois deploys
      merge: (persisted, current) => ({ ...current, ...sanitizeLearner(persisted) }),
    },
  ),
);

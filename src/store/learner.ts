import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { curriculum } from '@/content';
import { getConcept } from '@/engine/curriculum';
import { isPassing } from '@/engine/evaluate';
import {
  addClaim,
  ensureConcept,
  emptyGraph,
  excerpt,
  type KnowledgeGraph,
} from '@/engine/knowledge';
import { newMastery, observe } from '@/engine/mastery';
import {
  startMeasure,
  submitAnswer,
  isMeasureDone,
  type MeasureState,
  type Outcome,
} from '@/engine/measure';
import { acceptPlan, makePlan, revealGap } from '@/engine/plan';
import { pickPractice, scheduleReview } from '@/engine/practice';
import {
  gapSuspected,
  isLessonDone,
  startLesson,
  step,
  type LessonEvent,
  type LessonState,
} from '@/engine/teach';
import type { ConceptId, MasteryState, Plan } from '@/engine/types';
import { storage } from './storage';

export const LEARNER_VERSION = 1;

export interface PracticeRef {
  conceptId: ConceptId;
  practiceId: string;
}

interface Data {
  sessionId: string;
  goal?: ConceptId;
  measure?: MeasureState;
  mastery: Record<string, MasteryState>;
  plan?: Plan;
  lessons: Record<string, LessonState>;
  completed: string[];
  seenPractice: string[];
  practiceSet: PracticeRef[];
  practiceIndex: number;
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
  drawPractice: (count?: number, focus?: ConceptId) => void;
  claim: (r: { conceptId: ConceptId; label: string; reasoning?: string }) => void;
  answerPractice: (r: {
    ref: PracticeRef;
    correct: boolean;
    confidence: number;
    claim?: string;
    reasoning?: string;
  }) => void;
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
  lessons: {},
  completed: [],
  seenPractice: [],
  practiceSet: [],
  practiceIndex: 0,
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
  typeof id === 'string' && curriculum.byId.has(id as ConceptId);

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

  const lessons: Record<string, LessonState> = {};
  if (isRecord(p.lessons))
    for (const [k, v] of Object.entries(p.lessons)) {
      if (!known(k) || !isRecord(v) || !Number.isInteger(v.index)) continue;
      const total = getConcept(curriculum, k).lesson.length;
      if ((v.index as number) < 0 || (v.index as number) > total) continue;
      lessons[k] = {
        ...(v as unknown as LessonState),
        conceptId: k,
        predictions: Array.isArray(v.predictions)
          ? (v.predictions as LessonState['predictions'])
          : [],
        checks: Array.isArray(v.checks) ? (v.checks as LessonState['checks']) : [],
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
      getConcept(curriculum, r.conceptId).practice.some((x) => x.id === r.practiceId),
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

  return {
    sessionId: typeof p.sessionId === 'string' && p.sessionId ? p.sessionId : base.sessionId,
    goal,
    measure,
    mastery,
    plan,
    lessons,
    completed: strings(p.completed).filter(known),
    seenPractice: strings(p.seenPractice),
    practiceSet,
    practiceIndex:
      typeof p.practiceIndex === 'number' && p.practiceIndex >= 0 && practiceSet.length
        ? Math.floor(p.practiceIndex)
        : 0,
    graph: { nodes, edges },
    notice: typeof p.notice === 'string' ? p.notice : undefined,
  };
}

export function migrateLearner(persisted: unknown, version: number): Data {
  if (version < 1) return fresh();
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
        const plan = makePlan(curriculum, m.goal, knownOf(mastery));
        let graph = s.graph;
        for (const id of [...plan.steps, m.goal])
          graph = ensureConcept(graph, curriculum, id, s.sessionId, now);
        return { measure: undefined, mastery, plan, graph };
      };

      return {
        ...fresh(),
        chooseGoal: (goal) =>
          set((s) => ({
            goal,
            plan: undefined,
            measure: startMeasure(curriculum, goal, knownOf(s.mastery)),
          })),
        answerMeasure: (o) =>
          set((s) => {
            if (!s.measure) return s;
            const next = submitAnswer(curriculum, s.measure, o);
            return isMeasureDone(curriculum, next) ? finalize(s, next) : { measure: next };
          }),
        finishMeasure: () => set((s) => (s.measure ? finalize(s, s.measure) : s)),
        accept: () => set((s) => (s.plan ? { plan: acceptPlan(s.plan, Date.now()) } : s)),
        beginLesson: (id) =>
          set((s) =>
            s.lessons[id]
              ? s
              : { lessons: { ...s.lessons, [id]: startLesson(getConcept(curriculum, id)) } },
          ),
        lessonEvent: (id, e) =>
          set((s) => {
            const concept = getConcept(curriculum, id);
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
                out.plan = revealGap(curriculum, s.plan, known, gap);
                out.mastery = withMastery(
                  s.mastery,
                  gap,
                  (m) => ({ ...m, pKnown: Math.min(m.pKnown, 0.3) }),
                  now,
                );
                out.notice = `Percebi uma lacuna em “${getConcept(curriculum, gap).title}”. Atualizei o seu plano para revisitá-la antes.`;
              }
            }

            // lição concluída: domínio, revisão espaçada e afirmações no grafo
            if (e.type === 'continue' && isLessonDone(concept, next) && !s.completed.includes(id)) {
              const mastery = withMastery(
                s.mastery,
                id,
                (m) => {
                  const o = observe(m, true, next.failures === 0 ? 4 : 3, now);
                  return scheduleReview(
                    { ...o, pKnown: Math.min(0.99, o.pKnown + (next.failures === 0 ? 0.1 : 0)) },
                    true,
                    now,
                  );
                },
                now,
              );
              let graph = ensureConcept(s.graph, curriculum, id, s.sessionId, now);
              for (const c of next.checks.filter((x) => isPassing(x.evaluation))) {
                graph = addClaim(graph, curriculum, {
                  conceptId: id,
                  label: excerpt(c.answer),
                  reasoning: c.evaluation.feedback,
                  kind: 'supports',
                  sessionId: s.sessionId,
                  now,
                });
              }
              for (const p of next.predictions) {
                graph = addClaim(graph, curriculum, {
                  conceptId: id,
                  label: `Minha previsão: ${excerpt(p.answer, 120)}`,
                  reasoning: 'Previsão feita antes da explicação.',
                  kind: 'contrasts',
                  sessionId: s.sessionId,
                  now,
                });
              }
              out.mastery = mastery;
              out.graph = graph;
              out.completed = [...s.completed, id];
              if (s.plan)
                out.plan = {
                  ...makePlan(curriculum, s.plan.goal, knownOf(mastery)),
                  acceptedAt: s.plan.acceptedAt,
                };
            }
            return out;
          }),
        drawPractice: (count = 4, focus) =>
          set((s) => {
            const studied = Object.fromEntries(
              Object.entries(s.mastery).filter(
                ([k, m]) => m.attempts > 0 && (!focus || k === focus),
              ),
            );
            const picks = pickPractice(curriculum, studied, {
              now: Date.now(),
              count,
              seen: s.seenPractice,
              seed: Date.now(),
            });
            return {
              practiceSet: picks.map((p) => ({
                conceptId: p.conceptId,
                practiceId: p.practice.id,
              })),
              practiceIndex: 0,
            };
          }),
        claim: ({ conceptId, label, reasoning }) =>
          set((s) => ({
            graph: addClaim(s.graph, curriculum, {
              conceptId,
              label: excerpt(label),
              reasoning,
              kind: 'applies',
              sessionId: s.sessionId,
              now: Date.now(),
            }),
          })),
        answerPractice: ({ ref, correct, confidence, claim, reasoning }) =>
          set((s) => {
            const now = Date.now();
            const mastery = withMastery(
              s.mastery,
              ref.conceptId,
              (m) => scheduleReview(observe(m, correct, confidence, now), correct, now),
              now,
            );
            const graph =
              claim && correct
                ? addClaim(s.graph, curriculum, {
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
              seenPractice: s.seenPractice.includes(ref.practiceId)
                ? s.seenPractice
                : [...s.seenPractice, ref.practiceId],
              practiceIndex: s.practiceIndex + 1,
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
        plan: s.plan,
        lessons: s.lessons,
        completed: s.completed,
        seenPractice: s.seenPractice,
        practiceSet: s.practiceSet,
        practiceIndex: s.practiceIndex,
        graph: s.graph,
        notice: s.notice,
      }),
      migrate: (p, v) => migrateLearner(p, v) as LearnerState,
      // vale também quando a versão não muda: o currículo pode ter mudado entre dois deploys
      merge: (persisted, current) => ({ ...current, ...sanitizeLearner(persisted) }),
    },
  ),
);

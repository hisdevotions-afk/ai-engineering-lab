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
import { MASTERED, newMastery, observe } from '@/engine/mastery';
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

export function migrateLearner(persisted: unknown, version: number): Data {
  if (version < 1 || typeof persisted !== 'object' || persisted === null) return fresh();
  return { ...fresh(), ...(persisted as Partial<Data>) };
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
                    { ...o, pKnown: Math.max(o.pKnown, MASTERED + 0.05) },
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
    },
  ),
);

import { getConcept, prerequisiteClosure, type Curriculum } from './curriculum';
import { isMastered } from './mastery';
import type { ConceptId, Plan } from './types';

type Known = Partial<Record<ConceptId, number>>;

/** Fecho de pré-requisitos do objetivo (+ o objetivo) menos os dominados, em ordem topológica. */
export function makePlan(cur: Curriculum, goal: ConceptId, known: Known): Plan {
  const wanted = new Set([...prerequisiteClosure(cur, goal), goal]);
  const steps = cur.order.filter((c) => wanted.has(c) && !isMastered(known[c] ?? 0));
  const rationale = {} as Record<ConceptId, string>;
  for (const id of steps) {
    const c = getConcept(cur, id);
    const p = known[id];
    const needs = c.prerequisites;
    const why =
      id === goal ? 'É o seu objetivo.' : 'É pré-requisito, direto ou indireto, do seu objetivo.';
    const state =
      p === undefined
        ? 'Ainda não foi medido.'
        : p < 0.5
          ? 'O diagnóstico mostrou uma lacuna aqui.'
          : 'Você mostrou um domínio frágil aqui.';
    const after = needs.length
      ? ` Vem depois de ${needs.map((n) => getConcept(cur, n).title).join(', ')}.`
      : '';
    rationale[id] = `${why} ${state}${after}`;
  }
  return { goal, steps, rationale };
}

/** Recalcula o plano depois que uma verificação revelou uma lacuna em `conceptId`. */
export function revealGap(cur: Curriculum, plan: Plan, known: Known, conceptId: ConceptId): Plan {
  const next = makePlan(cur, plan.goal, {
    ...known,
    [conceptId]: Math.min(known[conceptId] ?? 0.3, 0.3),
  });
  return { ...next, acceptedAt: plan.acceptedAt };
}

export const acceptPlan = (plan: Plan, now: number): Plan => ({ ...plan, acceptedAt: now });

import { getConcept, prerequisiteClosure, type Curriculum } from './curriculum';
import { isMastered } from './mastery';
import type { Finding } from './measure';
import type { ConceptId, Plan } from './types';

type Known = Partial<Record<ConceptId, number>>;
type Findings = Partial<Record<ConceptId, Finding>>;

/** Fecho de pré-requisitos do objetivo (+ o objetivo) menos os dominados, em ordem topológica. */
export function makePlan(
  cur: Curriculum,
  goal: ConceptId,
  known: Known,
  findings: Findings = {},
): Plan {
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
    const wrong = findings[id]?.misconceptions ?? [];
    const seen = wrong.length
      ? ` Concepção a desfazer: ${wrong.map((w) => `“${w}”`).join(', ')}.`
      : '';
    rationale[id] = `${why} ${state}${after}${seen}`;
  }
  // limite não testado não é achado: o que foi deduzido sem pergunta fica à vista
  const assumed = [...wanted].filter((c) => findings[c]?.inferred && !steps.includes(c));
  return { goal, steps, rationale, ...(assumed.length ? { assumed } : {}) };
}

/** Recalcula o plano depois que uma verificação revelou uma lacuna em `conceptId`. */
export function revealGap(
  cur: Curriculum,
  plan: Plan,
  known: Known,
  conceptId: ConceptId,
  findings: Findings = {},
): Plan {
  const next = makePlan(
    cur,
    plan.goal,
    { ...known, [conceptId]: Math.min(known[conceptId] ?? 0.3, 0.3) },
    // a lacuna derrubou a dedução: deixa de ser "assumido"
    { ...findings, [conceptId]: { misconceptions: [], ...findings[conceptId], inferred: false } },
  );
  return { ...next, acceptedAt: plan.acceptedAt };
}

export const acceptPlan = (plan: Plan, now: number): Plan => ({ ...plan, acceptedAt: now });

/**
 * Próximo conceito a estudar fora do plano, para o aprendizado não ter fim: o primeiro, na ordem
 * do currículo, ainda não feito cujos pré-requisitos já estão feitos; senão, o primeiro não feito.
 */
export function nextToLearn(
  cur: Curriculum,
  known: Known,
  completed: readonly string[],
  skip?: ConceptId,
): ConceptId | undefined {
  const done = (c: ConceptId) => completed.includes(c) || isMastered(known[c] ?? 0);
  const open = cur.order.filter((c) => c !== skip && !done(c));
  return open.find((c) => getConcept(cur, c).prerequisites.every(done)) ?? open[0];
}

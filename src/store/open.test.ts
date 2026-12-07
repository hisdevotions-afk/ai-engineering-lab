// O motor roda sobre conceitos gerados no modo aberto exatamente como sobre o núcleo.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CONCEPTS } from '@/content';
import { getCurriculum, mergeOpenConcepts } from '@/content/registry';
import { getConcept } from '@/engine/curriculum';
import { evaluateChoice } from '@/engine/evaluate';
import { nextItem } from '@/engine/measure';
import { cid } from '@/engine/types';
import { validBundle } from '@/open/fixtures';
import { parseBundle, toConcepts } from '@/open/schema';
import { sanitizeLearner, useLearner } from './learner';

beforeAll(() => {
  const p = parseBundle(validBundle(), new Set(CONCEPTS.map((c) => c.id)));
  if (!p.ok) throw new Error(p.errors.join());
  const ctx = {
    topic: 't',
    model: 'm',
    now: 1,
    audit: { status: 'clean' as const, notes: [] },
    core: CONCEPTS,
  };
  expect(mergeOpenConcepts(toConcepts(p.value, ctx).concepts)).toBe(true);
});
beforeEach(() => useLearner.getState().reset());

describe('conceitos gerados no motor', () => {
  it('diagnóstico → plano (base antes da meta) → lição → domínio', () => {
    const goal = cid('ia-tema-meta');
    useLearner.getState().chooseGoal(goal);
    let guard = 0;
    while (useLearner.getState().measure && guard++ < 30) {
      if (!nextItem(getCurriculum(), useLearner.getState().measure!)) break;
      useLearner.getState().answerMeasure({ correct: false, confidence: 70 });
    }
    const plan = useLearner.getState().plan!;
    expect(plan.steps).toEqual(['ia-base-do-tema', 'ia-tema-meta']);

    const id = cid('ia-base-do-tema');
    const c = getConcept(getCurriculum(), id);
    useLearner.getState().beginLesson(id);
    for (const step of c.lesson) {
      if (step.kind === 'predict')
        useLearner.getState().lessonEvent(id, { type: 'predict', answer: 'x' });
      if (step.kind === 'check' && step.item.kind === 'choice') {
        const item = step.item;
        useLearner.getState().lessonEvent(id, {
          type: 'check',
          answer: item.options.find((o) => o.id === item.correct)!.text,
          evaluation: evaluateChoice(item, item.correct),
          passed: true,
        });
      }
      useLearner.getState().lessonEvent(id, { type: 'continue' });
    }
    expect(useLearner.getState().completed).toContain(id);
  });

  it('a hidratação aceita ids gerados e descarta os que sumiram', () => {
    const s = sanitizeLearner({
      goal: 'ia-tema-meta',
      mastery: { 'ia-base-do-tema': { pKnown: 0.9, attempts: 2 }, 'ia-removido': { pKnown: 1 } },
      completed: ['ia-base-do-tema', 'ia-removido'],
    });
    expect(s.goal).toBe('ia-tema-meta');
    expect(Object.keys(s.mastery)).toEqual(['ia-base-do-tema']);
    expect(s.completed).toEqual(['ia-base-do-tema']);
  });
});

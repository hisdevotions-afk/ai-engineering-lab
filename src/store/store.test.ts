import { beforeEach, describe, expect, it } from 'vitest';
import { cid } from '@/engine/types';
import { curriculum } from '@/content';
import { migrateLearner, useLearner } from './learner';
import { migrateSettings, useSettings } from './settings';
import { evaluateChoice } from '@/engine/evaluate';
import { getConcept } from '@/engine/curriculum';
import { nextItem } from '@/engine/measure';

beforeEach(() => useLearner.getState().reset());

describe('learner store', () => {
  it('diagnóstico → plano só com lacunas → lição → grafo ganha claims', () => {
    const s = useLearner.getState();
    s.chooseGoal(cid('rag-basico'));
    // erra tudo no diagnóstico (opção sempre errada)
    let guard = 0;
    while (useLearner.getState().measure && guard++ < 60) {
      const m = useLearner.getState().measure!;
      const n = nextItem(curriculum, m);
      if (!n) break;
      useLearner.getState().answerMeasure({ correct: false, confidence: 3 });
    }
    const plan = useLearner.getState().plan!;
    expect(plan.goal).toBe('rag-basico');
    expect(plan.steps.at(-1)).toBe('rag-basico');
    expect(plan.steps).toContain('tokens-e-contexto');
    useLearner.getState().accept();
    expect(useLearner.getState().plan!.acceptedAt).toBeGreaterThan(0);

    // faz a lição de tokens-e-contexto
    const id = cid('tokens-e-contexto');
    const c = getConcept(curriculum, id);
    const L = useLearner.getState();
    L.beginLesson(id);
    for (const stp of c.lesson) {
      if (stp.kind === 'predict') L.lessonEvent(id, { type: 'predict', answer: 'palpite' });
      if (stp.kind === 'check' && stp.item.kind === 'choice') {
        L.lessonEvent(id, {
          type: 'check',
          answer: stp.item.options.find((o) => o.id === (stp.item as { correct: string }).correct)!
            .text,
          evaluation: evaluateChoice(stp.item, (stp.item as { correct: string }).correct),
          passed: true,
        });
      }
      L.lessonEvent(id, { type: 'continue' });
    }
    const st = useLearner.getState();
    expect(st.completed).toContain(id);
    expect(st.mastery[id]!.pKnown).toBeGreaterThanOrEqual(0.8);
    expect(st.mastery[id]!.nextReview).toBeGreaterThan(Date.now());
    expect(st.graph.nodes.some((n) => n.kind === 'claim' && n.conceptId === id)).toBe(true);
    expect(st.plan!.steps).not.toContain(id);
  });
  it('duas falhas no check revelam lacuna e recalculam o plano', () => {
    const s = useLearner.getState();
    s.chooseGoal(cid('embeddings'));
    s.finishMeasure();
    // domínio dos pré-requisitos por inferência manual: tokens dominado
    useLearner.setState((x) => ({
      mastery: {
        ...x.mastery,
        'tokens-e-contexto': { ...x.mastery['tokens-e-contexto']!, pKnown: 0.9 },
      },
    }));
    useLearner.getState().accept();
    const id = cid('embeddings');
    const c = getConcept(curriculum, id);
    const chk = c.lesson.find((x) => x.kind === 'check')!;
    if (chk.kind !== 'check' || chk.item.kind !== 'choice') throw new Error();
    const L = useLearner.getState();
    L.beginLesson(id);
    const bad = evaluateChoice(chk.item, 'zzz');
    for (let i = 0; i < 2; i++) {
      // vai até o check
      let guard = 0;
      while (
        getConcept(curriculum, id).lesson[useLearner.getState().lessons[id]!.index]?.kind !==
          'check' &&
        guard++ < 10
      ) {
        const cs = useLearner.getState().lessons[id]!;
        const cur = c.lesson[cs.index]!;
        if (cur.kind === 'predict')
          useLearner.getState().lessonEvent(id, { type: 'predict', answer: 'x' });
        if (cur.kind === 'lab') useLearner.getState().lessonEvent(id, { type: 'lab', ok: true });
        useLearner.getState().lessonEvent(id, { type: 'continue' });
      }
      useLearner
        .getState()
        .lessonEvent(id, { type: 'check', answer: 'errado', evaluation: bad, passed: false });
    }
    expect(useLearner.getState().lessons[id]!.failures).toBe(2);
    expect(useLearner.getState().notice).toMatch(/lacuna/);
    expect(useLearner.getState().plan!.steps[0]).toBe('tokens-e-contexto');
  });
  it('persistência: migrate preserva dados e descarta versões inválidas', () => {
    expect(migrateLearner(undefined, 0).completed).toEqual([]);
    expect(migrateLearner({ completed: ['x'] }, 1).completed).toEqual(['x']);
    expect(migrateSettings({ llm: { model: 'm' } }, 1).llm.model).toBe('m');
    expect(migrateSettings('lixo', 1).llm.provider).toBe('openai');
  });
});

describe('settings store', () => {
  it('troca de provedor mantém a chave e aplica o preset', () => {
    useSettings.getState().update({ apiKey: 'abc' });
    useSettings.getState().setProvider('ollama');
    const { llm } = useSettings.getState();
    expect(llm.baseUrl).toContain('11434');
    expect(llm.apiKey).toBe('abc');
    useSettings.getState().clearKey();
    expect(useSettings.getState().llm.apiKey).toBe('');
  });
});

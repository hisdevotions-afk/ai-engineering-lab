import { beforeEach, describe, expect, it } from 'vitest';
import { cid } from '@/engine/types';
import { curriculum } from '@/content';
import { migrateLearner, useLearner } from './learner';
import { migrateSettings, sanitizeSettings, useSettings } from './settings';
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
      useLearner.getState().answerMeasure({ correct: false, confidence: 70 });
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
      if (stp.kind === 'lab') L.lessonEvent(id, { type: 'lab', ok: true });
      L.lessonEvent(id, { type: 'continue' });
    }
    const st = useLearner.getState();
    expect(st.completed).toContain(id);
    expect(st.mastery[id]!.pKnown).toBeLessThan(0.8); // sem piso forçado: vale o BKT (+ bônus pequeno)
    expect(st.mastery[id]!.pKnown).toBeGreaterThan(0.2);
    expect(st.mastery[id]!.nextReview).toBeGreaterThan(Date.now());
    expect(st.mastery[id]!.nextReview - Date.now()).toBeLessThanOrEqual(86_400_000);
    expect(st.graph.nodes.some((n) => n.kind === 'claim' && n.conceptId === id)).toBe(true);
    // a previsão ('palpite') pode estar errada: não vira afirmação do aluno
    expect(st.graph.nodes.some((n) => n.label.includes('palpite'))).toBe(false);
    expect(st.completed).toContain(id);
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
    expect(migrateLearner({ completed: ['embeddings'] }, 1).completed).toEqual(['embeddings']);
    expect(migrateSettings({ llm: { model: 'm' } }, 1).llm.model).toBe('m');
    expect(migrateSettings('lixo', 1).llm.provider).toBe('none');
  });
});

describe('settings store', () => {
  it('troca de provedor aplica o preset e NÃO leva a chave para o outro provedor', () => {
    useSettings.getState().update({ apiKey: 'abc' });
    useSettings.getState().setProvider('ollama');
    const { llm } = useSettings.getState();
    expect(llm.baseUrl).toContain('11434');
    expect(llm.apiKey).toBe('');
    useSettings.getState().update({ apiKey: 'xyz' });
    useSettings.getState().clearKey();
    expect(useSettings.getState().llm.apiKey).toBe('');
  });
});

describe('persistência: estado antigo ou corrompido não derruba o app', () => {
  it('descarta conceitos que não existem mais e formatos inválidos', async () => {
    const { sanitizeLearner } = await import('./learner');
    const s = sanitizeLearner({
      goal: 'removido',
      plan: { goal: 'removido', steps: ['removido'], rationale: {} },
      mastery: { embeddings: { pKnown: 0.9, attempts: 2 }, removido: { pKnown: 1 }, x: null },
      lessons: { embeddings: { index: 999 }, 'tokens-e-contexto': { index: 1 } },
      completed: ['embeddings', 'removido', 7],
      practiceSet: [{ conceptId: 'embeddings', practiceId: 'nao-existe' }],
      graph: {
        nodes: [
          { id: 'n1', label: 'a', conceptId: 'removido' },
          { id: 'n2', label: 'b' },
        ],
        edges: [{ from: 'n1', to: 'n2' }],
      },
    });
    expect(s.goal).toBeUndefined();
    expect(s.plan).toBeUndefined();
    expect(Object.keys(s.mastery)).toEqual(['embeddings']);
    expect(s.mastery.embeddings!.nextReview).toBeDefined();
    expect(Object.keys(s.lessons)).toEqual(['tokens-e-contexto']);
    expect(s.completed).toEqual(['embeddings']);
    expect(s.practiceSet).toEqual([]);
    expect(s.graph.nodes.map((n) => n.id)).toEqual(['n2']);
    expect(s.graph.edges).toEqual([]);
  });
  it('lixo vira estado novo', async () => {
    const { sanitizeLearner } = await import('./learner');
    for (const lixo of [null, 7, 'x', [], { mastery: null, graph: 3, completed: 'a' }]) {
      const s = sanitizeLearner(lixo);
      expect(s.mastery).toEqual({});
      expect(s.graph).toEqual({ nodes: [], edges: [], learned: [] });
      expect(s.completed).toEqual([]);
    }
  });
});

describe('sanitizeSettings (localStorage corrompido)', () => {
  const ok = { provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'm', apiKey: '' };
  const cases: [string, unknown][] = [
    ['model null', { llm: { ...ok, model: null } }],
    ['baseUrl número', { llm: { ...ok, baseUrl: 42 } }],
    ['apiKey objeto', { llm: { ...ok, apiKey: { x: 1 } } }],
    ['provider desconhecido', { llm: { ...ok, provider: 'inexistente' } }],
    ['llm string', { llm: 'lixo' }],
    ['provider objeto', { llm: { ...ok, provider: {} } }],
    ['raiz null', null],
  ];
  for (const [nome, raw] of cases) {
    it(`${nome}: volta ao padrão e os campos ficam strings`, () => {
      const { llm } = sanitizeSettings(raw);
      for (const k of ['provider', 'baseUrl', 'model', 'apiKey'] as const)
        expect(typeof llm[k]).toBe('string');
      expect([
        'none',
        'ollama',
        'lmstudio',
        'custom',
        'openrouter',
        'openai',
        'anthropic',
      ]).toContain(llm.provider);
      expect(() => llm.model.trim()).not.toThrow();
    });
  }
  it('mantém valores válidos', () => {
    expect(sanitizeSettings({ llm: { ...ok, model: 'x', apiKey: 'k' } }).llm).toMatchObject({
      model: 'x',
      apiKey: 'k',
    });
  });
  it('mesmo na versão atual (merge), estado corrompido é saneado ao reidratar', async () => {
    await useSettings.persist.getOptions().storage!.setItem('ael-settings', {
      state: { llm: { ...ok, model: null } } as never,
      version: 1,
    });
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().llm.model).toBe('gpt-4o-mini');
    expect(useSettings.getState().llm.model.trim()).toBeTruthy();
  });
});

describe('store: confiança v2, achados e reteste', () => {
  it('v1 → v2 converte a confiança de um diagnóstico em andamento', () => {
    const m = {
      goal: 'rag-basico',
      queue: [],
      pKnown: {},
      assessed: [],
      current: {
        conceptId: 'tokens-e-contexto',
        outcomes: [{ correct: true, confidence: 4 }],
        p: 0.5,
      },
    };
    const out = migrateLearner({ goal: 'rag-basico', measure: m }, 1);
    expect(out.measure!.current!.outcomes[0]!.confidence).toBe(90);
  });

  it('diagnóstico guarda concepções erradas e o plano as usa', () => {
    useLearner.getState().chooseGoal(cid('embeddings'));
    let guard = 0;
    while (useLearner.getState().measure && guard++ < 60)
      useLearner
        .getState()
        .answerMeasure({ correct: false, confidence: 90, misconception: 'maior é melhor' });
    const { findings, plan } = useLearner.getState();
    expect(Object.values(findings).some((f) => f.misconceptions.includes('maior é melhor'))).toBe(
      true,
    );
    expect(Object.values(plan!.rationale).join(' ')).toContain('“maior é melhor”');
  });

  const id = cid('tokens-e-contexto');
  const questions = () => getConcept(curriculum, id).practice.filter((x) => x.item.kind !== 'lab');
  const answer = (ok: boolean, confidence: number, hintsUsed?: number) => {
    const s = useLearner.getState();
    s.savePracticeResult({
      kind: 'question',
      ref: s.practiceSet[s.practiceIndex]!,
      index: s.practiceIndex,
      answer: 'x',
      confidence,
      evaluation: { score: ok ? 1 : 0, met: [], missed: [], feedback: '', source: 'rubric' },
      ...(hintsUsed ? { hintsUsed } : {}),
    });
    useLearner.getState().answerPractice();
  };

  it('erro na prática ganha reteste em outro problema no fim; reteste não gera outro', () => {
    const p1 = questions()[0]!;
    useLearner.setState({ practiceSet: [{ conceptId: id, practiceId: p1.id }], practiceIndex: 0 });
    answer(false, 50);
    const set = useLearner.getState().practiceSet;
    expect(set).toHaveLength(2);
    expect(set[1]).toMatchObject({ conceptId: id, retest: true });
    expect(set[1]!.practiceId).not.toBe(p1.id);

    // tokens-e-contexto só tem problemas de pergunta: o reteste também é
    answer(false, 50);
    expect(useLearner.getState().practiceSet).toHaveLength(2);
  });

  it('acerto que precisou do nome do conceito também volta para reteste', () => {
    useLearner.setState({
      practiceSet: [{ conceptId: id, practiceId: questions()[0]!.id }],
      practiceIndex: 0,
    });
    answer(true, 90, 2);
    expect(useLearner.getState().practiceSet).toHaveLength(2);
    expect(useLearner.getState().mastery[id]!.reviewStage).toBe(0);
  });

  it('lab pulado conta como erro e gera reteste', () => {
    const emb = cid('embeddings');
    const lab = getConcept(curriculum, emb).practice.find((x) => x.item.kind === 'lab')!;
    const ref = { conceptId: emb, practiceId: lab.id };
    useLearner.setState({ practiceSet: [ref], practiceIndex: 0 });
    useLearner.getState().savePracticeResult({ kind: 'lab', ref, index: 0, skipped: true });
    useLearner.getState().answerPractice();
    expect(useLearner.getState().practiceSet).toHaveLength(2);
    expect(useLearner.getState().mastery[emb]!.reviewStage).toBe(0);
  });
});

describe('store: grafo de ideias e leitura', () => {
  it('concluir uma lição registra as ideias dela no grafo', () => {
    const id = cid('tokens-e-contexto');
    const c = getConcept(curriculum, id);
    const L = useLearner.getState();
    L.beginLesson(id);
    for (const stp of c.lesson) {
      if (stp.kind === 'predict') L.lessonEvent(id, { type: 'predict', answer: 'palpite' });
      if (stp.kind === 'check' && stp.item.kind === 'choice')
        L.lessonEvent(id, {
          type: 'check',
          answer: 'x',
          evaluation: evaluateChoice(stp.item, stp.item.correct),
          passed: true,
        });
      if (stp.kind === 'lab') L.lessonEvent(id, { type: 'lab', ok: true });
      L.lessonEvent(id, { type: 'continue', reading: stp.kind === 'explain' ? 'li' : undefined });
    }
    const s = useLearner.getState();
    expect(s.completed).toContain(id);
    expect(s.graph.learned.map((l) => l.id)).toEqual(c.propositions!.map((p) => p.id));
    expect(s.lessons[id]!.readings!.length).toBe(
      c.lesson.filter((x) => x.kind === 'explain').length,
    );
  });

  it('grafo salvo antes das ideias deriva das lições concluídas', async () => {
    const { sanitizeLearner } = await import('./learner');
    const s = sanitizeLearner({
      completed: ['tokens-e-contexto'],
      graph: { nodes: [], edges: [] },
    });
    expect(s.graph.learned.map((l) => l.id)).toContain('tok-janela');
    const lixo = sanitizeLearner({ graph: { nodes: [], edges: [], learned: [{ id: 'nada' }, 3] } });
    expect(lixo.graph.learned).toEqual([]);
  });
});

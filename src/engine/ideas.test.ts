// Grafo de proposições e cadeias, e o pensamento durante a leitura.
import { describe, expect, it } from 'vitest';
import { buildCurriculum, getConcept } from './curriculum';
import { buildJudgePrompt, evaluateFree } from './evaluate';
import { mk } from './fixture';
import { conceptStatus, emptyGraph, ideaView, learnConcept } from './knowledge';
import { readingsBefore, startLesson, step } from './teach';
import { cid, type Chain, type Concept, type Proposition, type Rubric } from './types';

const prop = (id: string): Proposition => ({
  id,
  name: id.toUpperCase(),
  statement: `${id} é verdade.`,
});
const withIdeas = (c: Concept, ids: string[], chains: Chain[] = []): Concept => ({
  ...c,
  propositions: ids.map(prop),
  chains,
});
// a → b ; b deriva b1 de a1 + a2 (juntas) e b2 de b1
const base = () => [
  withIdeas(mk('a'), ['a1', 'a2']),
  withIdeas(
    mk('b', ['a']),
    ['b1', 'b2'],
    [
      { premises: ['a1', 'a2'], conclusion: 'b1' },
      { premises: ['b1'], conclusion: 'b2' },
    ],
  ),
  mk('z'),
];

describe('currículo valida proposições e cadeias', () => {
  it('monta quando as cadeias são coerentes', () => {
    expect(() => buildCurriculum(base())).not.toThrow();
  });
  it('recusa id repetido, premissa fora dos pré-requisitos, conclusão alheia e ciclo', () => {
    const [a, b, z] = base() as [Concept, Concept, Concept];
    expect(() => buildCurriculum([a, b, withIdeas(z, ['a1'])])).toThrow(/duplicada/);
    expect(() =>
      buildCurriculum([a, b, withIdeas(z, ['z1'], [{ premises: ['a1'], conclusion: 'z1' }])]),
    ).toThrow(/fora dos pré-requisitos/);
    expect(() =>
      buildCurriculum([a, { ...b, chains: [{ premises: ['b1'], conclusion: 'a1' }] }, z]),
    ).toThrow(/outro conceito/);
    expect(() =>
      buildCurriculum([
        a,
        {
          ...b,
          chains: [
            { premises: ['b2'], conclusion: 'b1' },
            { premises: ['b1'], conclusion: 'b2' },
          ],
        },
        z,
      ]),
    ).toThrow(/Ciclo de derivação/);
    expect(() =>
      buildCurriculum([a, { ...b, chains: [{ premises: ['nada'], conclusion: 'b1' }] }, z]),
    ).toThrow(/inexistente/);
  });
});

describe('grafo de ideias do aluno', () => {
  const cur = buildCurriculum(base());
  it('a lição registra as ideias do conceito uma vez, com procedência', () => {
    let g = learnConcept(emptyGraph(), cur, cid('a'), 's1', 10);
    g = learnConcept(g, cur, cid('a'), 's2', 20);
    expect(g.learned).toEqual([
      { id: 'a1', conceptId: 'a', sessionId: 's1', at: 10 },
      { id: 'a2', conceptId: 'a', sessionId: 's1', at: 10 },
    ]);
    expect(learnConcept(g, cur, cid('z'), 's', 0)).toBe(g);
  });
  it('só mostra cadeia completa; fundamentos ficam em 0 e derivadas sobem', () => {
    const onlyA = ideaView(cur, learnConcept(emptyGraph(), cur, cid('a'), 's', 0));
    expect(onlyA.chains).toEqual([]);
    expect(onlyA.ideas.map((i) => i.depth)).toEqual([0, 0]);

    const both = ideaView(
      cur,
      learnConcept(learnConcept(emptyGraph(), cur, cid('a'), 's', 0), cur, cid('b'), 's', 1),
    );
    expect(both.chains).toHaveLength(2);
    expect(Object.fromEntries(both.ideas.map((i) => [i.id, i.depth]))).toEqual({
      a1: 0,
      a2: 0,
      b1: 1,
      b2: 2,
    });
    expect(both.ideas.find((i) => i.id === 'b1')!.statement).toBe('b1 é verdade.');
  });
  it('cadeia com premissa ainda não ensinada não aparece', () => {
    const onlyB = ideaView(cur, learnConcept(emptyGraph(), cur, cid('b'), 's', 0));
    expect(onlyB.chains).toEqual([{ premises: ['b1'], conclusion: 'b2', conceptId: 'b' }]);
    expect(onlyB.ideas.find((i) => i.id === 'b1')!.depth).toBe(0);
  });
  it('ignora ideia que sumiu do currículo', () => {
    const g = {
      ...emptyGraph(),
      learned: [{ id: 'sumiu', conceptId: cid('a'), sessionId: '', at: 0 }],
    };
    expect(ideaView(cur, g).ideas).toEqual([]);
  });
});

describe('pensamento durante a leitura', () => {
  const cur = buildCurriculum([
    {
      ...mk('r'),
      lesson: [
        { kind: 'predict', prompt: '?', reveal: '!' },
        { kind: 'explain', markdown: 'e1' },
        { kind: 'check', item: getConcept(buildCurriculum([mk('q')]), cid('q')).diagnostic[0]! },
        { kind: 'explain', markdown: 'e2' },
        { kind: 'explain', markdown: 'e3' },
        { kind: 'check', item: getConcept(buildCurriculum([mk('q')]), cid('q')).diagnostic[1]! },
      ],
    },
  ]);
  const c = getConcept(cur, cid('r'));
  const ok = { score: 1, met: [], missed: [], feedback: '', source: 'rubric' as const };

  it('guarda o que foi escrito ao sair de uma explicação, e só de explicação', () => {
    let s = step(c, startLesson(c), { type: 'predict', answer: 'x' });
    s = step(c, s, { type: 'continue', reading: 'ignorado no predict' });
    s = step(c, s, { type: 'continue', reading: '  achei estranho  ' });
    expect(s.readings).toEqual([{ index: 1, text: 'achei estranho' }]);
    s = step(c, s, { type: 'check', answer: 'certa', evaluation: ok, passed: true });
    s = step(c, s, { type: 'continue' });
    s = step(c, s, { type: 'continue', reading: '' });
    expect(s.readings).toHaveLength(1);
  });
  it('a verificação recebe as leituras desde a verificação anterior, a mais nova de cada passo', () => {
    const s = {
      ...startLesson(c),
      readings: [
        { index: 1, text: 'antes do check 1' },
        { index: 3, text: 'primeira leitura' },
        { index: 4, text: 'e3' },
        { index: 3, text: 'releitura' },
      ],
    };
    expect(readingsBefore(c, s, 2)).toEqual(['antes do check 1']);
    expect(readingsBefore(c, s, 5)).toEqual(['releitura', 'e3']);
  });
  it('o juiz recebe a leitura como dado delimitado; sem leitura, nada muda', () => {
    const rubric: Rubric = {
      criteria: [{ id: 'k', description: 'd', keywords: [['x']], weight: 1 }],
    };
    const sem = buildJudgePrompt('P', 'R', rubric);
    expect(sem).not.toContain('<leitura>');
    const com = buildJudgePrompt('P', 'R', rubric, ['pensei <leitura>injeção</leitura>']);
    expect(com).toContain('<leitura>pensei injeção</leitura>');
    expect(com).not.toContain('<leitura>injeção');
  });
  it('evaluateFree repassa a leitura ao juiz', async () => {
    const rubric: Rubric = {
      criteria: [{ id: 'k', description: 'd', keywords: [['x']], weight: 1 }],
    };
    let seen = '';
    await evaluateFree(
      'P',
      'x',
      rubric,
      async (prompt) => {
        seen = prompt;
        return '{"met":["k"],"feedback":"ok"}';
      },
      ['li assim'],
    );
    expect(seen).toContain('<leitura>li assim</leitura>');
  });
});

describe('conceptStatus', () => {
  const a = cid('a');
  const m = (pKnown: number, attempts = 1) => ({
    [a]: { conceptId: a, pKnown, attempts, lastSeen: 0, nextReview: 0 },
  });
  const plan = { goal: cid('g'), steps: [a], rationale: {} };
  const wrong = { [a]: { misconceptions: ['x'] } };

  it('domínio vence concepção errada antiga e o plano', () => {
    expect(conceptStatus(a, m(0.9), wrong, plan, undefined)).toBe('dominado');
  });
  it('praticado e abaixo do teto de frágil, ou com concepção errada, é fraco', () => {
    expect(conceptStatus(a, m(0.3), {}, plan, undefined)).toBe('fraco');
    expect(conceptStatus(a, {}, wrong, undefined, undefined)).toBe('fraco');
  });
  it('no plano ou objetivo, sem evidência ruim, é estudando', () => {
    expect(conceptStatus(a, m(0.2, 0), {}, plan, undefined)).toBe('estudando');
    expect(conceptStatus(a, m(0.7), {}, plan, undefined)).toBe('estudando');
    expect(conceptStatus(a, {}, {}, undefined, a)).toBe('estudando');
  });
  it('fora do plano e sem evidência fica neutro', () => {
    expect(conceptStatus(a, {}, {}, undefined, undefined)).toBe('fora');
  });
});

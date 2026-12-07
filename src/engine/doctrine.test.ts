// Regras de confiança, achados do diagnóstico e prática com dicas (ver docs/ARQUITETURA.md).
import { describe, expect, it } from 'vitest';
import { getConcept } from './curriculum';
import { fixtureCurriculum } from './fixture';
import { FRAGILE_CAP, MASTERED, fromLegacyConfidence, updateKnown } from './mastery';
import { isMeasureDone, startMeasure, submitAnswer, type MeasureState } from './measure';
import { makePlan, revealGap } from './plan';
import { hintLadder, practiceCredit, retestFor } from './practice';
import { cid, type ConceptId } from './types';

const cur = fixtureCurriculum();
const all = (s: MeasureState, correct: boolean, confidence: number, misconception?: string) => {
  while (!isMeasureDone(cur, s)) s = submitAnswer(cur, s, { correct, confidence, misconception });
  return s;
};

describe('confiança como probabilidade', () => {
  it('acerto com confiança no nível do acaso é chute: não conta como evidência', () => {
    expect(updateKnown(0.3, true, 25, 0.25)).toBe(0.3);
    expect(updateKnown(0.3, true, 50, 0.5)).toBe(0.3);
    expect(updateKnown(0.3, true, 50, 0.25)).toBeGreaterThan(0.3);
  });
  it('acerto abaixo de 50 é frágil; erro com 90+ é concepção firme e pesa mais', () => {
    expect(updateKnown(0.2, true, 30, 0.25)).toBeLessThanOrEqual(FRAGILE_CAP);
    expect(updateKnown(0.6, false, 90)).toBeLessThan(updateKnown(0.6, false, 70));
  });
  it('escala antiga 1–5 vira probabilidade', () => {
    expect([1, 2, 3, 4, 5].map(fromLegacyConfidence)).toEqual([0, 30, 50, 90, 100]);
  });
  it('dois acertos em cara ou coroa numa binária não são domínio', () => {
    const s = all(startMeasure(cur, cid('b')), true, 50);
    expect(s.pKnown[cid('a')]!).toBeLessThan(MASTERED);
    expect(s.findings![cid('a')]!.floor).toBeUndefined();
  });
});

describe('achados do diagnóstico', () => {
  it('erro guarda a concepção errada e o teto; o plano a mostra no motivo', () => {
    const s = all(startMeasure(cur, cid('b')), false, 90, 'erro comum');
    const f = s.findings![cid('a')]!;
    expect(f.misconceptions).toEqual(['erro comum']);
    expect(f.ceiling).toBe(2);
    const plan = makePlan(cur, cid('b'), s.pKnown, s.findings);
    expect(plan.rationale[cid('a')]).toContain('“erro comum”');
  });
  it('acerto convicto marca o piso', () => {
    const s = all(startMeasure(cur, cid('b')), true, 100);
    expect(s.findings![cid('a')]!.floor).toBe(2);
  });
  it('domínio deduzido fica marcado como inferido e aparece no plano como assumido', () => {
    const s = all(startMeasure(cur, cid('e')), true, 100);
    for (const id of ['a', 'b']) expect(s.findings![id as ConceptId]!.inferred).toBe(true);
    for (const id of ['c', 'd']) expect(s.findings![id as ConceptId]!.inferred).toBe(false);
    const plan = makePlan(cur, cid('e'), s.pKnown, s.findings);
    expect(plan.steps).toEqual([]);
    expect(new Set(plan.assumed)).toEqual(new Set(['a', 'b']));
  });
  it('lacuna revelada num inferido deixa de ser assumida', () => {
    const s = all(startMeasure(cur, cid('e')), true, 100);
    const plan = makePlan(cur, cid('e'), s.pKnown, s.findings);
    const next = revealGap(cur, plan, s.pKnown, cid('b'), s.findings);
    expect(next.steps).toContain('b');
    expect(next.assumed).toEqual(['a']);
  });
});

describe('prática: dicas e reteste', () => {
  const concept = getConcept(cur, cid('a'));
  it('a escada padrão redireciona, nomeia o conceito e esboça; dicas próprias têm prioridade', () => {
    const ladder = hintLadder(concept, concept.practice[0]!);
    expect(ladder).toHaveLength(3);
    expect(ladder[1]).toContain(concept.title);
    expect(hintLadder(concept, { ...concept.practice[0]!, hints: ['só esta'] })).toEqual([
      'só esta',
    ]);
  });
  it('redirecionar é de graça; nomear o conceito torna o acerto frágil e não avança a revisão', () => {
    expect(practiceCredit(true, 90, 0)).toEqual({ confidence: 90, success: true });
    expect(practiceCredit(true, 90, 1)).toEqual({ confidence: 90, success: true });
    expect(practiceCredit(true, 90, 2)).toEqual({ confidence: 30, success: false });
    expect(practiceCredit(false, 90, 0).success).toBe(false);
  });
  it('reteste é outro problema do mesmo conceito, preferindo não usado e contexto diferente', () => {
    expect(retestFor(cur, cid('a'), 'a-p1', ['a-p1'])).toBe('a-p2');
    expect(retestFor(cur, cid('a'), 'a-p2', ['a-p2'])).toBe('a-p1');
    const solo = { ...concept, practice: [concept.practice[0]!] };
    const one = { ...cur, byId: new Map([[cid('a'), solo]]) };
    expect(retestFor(one, cid('a'), 'a-p1', [])).toBeUndefined();
  });
});

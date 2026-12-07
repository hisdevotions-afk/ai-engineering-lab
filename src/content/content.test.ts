import { describe, expect, it } from 'vitest';
import { evaluateRubric } from '@/engine/evaluate';
import { prerequisiteClosure } from '@/engine/curriculum';
import { isMeasureDone, nextItem, startMeasure, submitAnswer } from '@/engine/measure';
import { cid } from '@/engine/types';
import type { DiagnosticItem } from '@/engine/types';
import { CONCEPTS, curriculum } from './index';

const diagItems = (c: (typeof CONCEPTS)[number]): DiagnosticItem[] => [
  ...c.diagnostic,
  ...c.lesson.flatMap((s) => (s.kind === 'check' ? [s.item] : [])),
  ...c.practice.flatMap((p) => (p.item.kind === 'lab' ? [] : [p.item])),
];

describe('currículo', () => {
  it('tem os 11 conceitos e a DAG é válida (sem ciclo, ids existentes)', () => {
    expect(CONCEPTS).toHaveLength(11);
    expect(curriculum.order).toHaveLength(11);
    expect(prerequisiteClosure(curriculum, CONCEPTS.at(-1)!.id).length).toBeGreaterThan(0);
  });
  it('RAG e agentes dependem de engenharia de contexto, que depende de tokens', () => {
    const closure = (id: string) => prerequisiteClosure(curriculum, id as never);
    expect(closure('rag-basico')).toContain('engenharia-de-contexto');
    expect(closure('agentes-e-ferramentas')).toContain('engenharia-de-contexto');
    expect(closure('engenharia-de-contexto')).toEqual(['tokens-e-contexto']);
  });
  it('diagnóstico real: especialista só responde o topo; iniciante desce até o básico', () => {
    const play = (correct: boolean) => {
      let s = startMeasure(curriculum, cid('rag-basico'));
      const asked: { concept: string; level: number }[] = [];
      while (!isMeasureDone(curriculum, s) && asked.length < 80) {
        const n = nextItem(curriculum, s)!;
        asked.push({ concept: n.conceptId, level: n.item.level! });
        s = submitAnswer(curriculum, s, { correct, confidence: 100 });
      }
      return { s, asked };
    };
    const expert = play(true);
    expect(new Set(expert.asked.map((a) => a.concept))).toEqual(
      new Set(['busca-vetorial', 'chunking', 'engenharia-de-contexto', 'rag-basico']),
    );
    expect(expert.asked.length).toBeLessThanOrEqual(8);
    for (const inferido of ['tokens-e-contexto', 'embeddings', 'similaridade-vetorial'])
      expect(expert.asked.map((a) => a.concept)).not.toContain(inferido);
    expect(
      expert.asked
        .filter((a, i, all) => all.findIndex((x) => x.concept === a.concept) === i)
        .every((a) => a.level >= 2),
    ).toBe(true);
    const novice = play(false);
    const touched = new Set(novice.asked.map((a) => a.concept));
    expect(touched.has('tokens-e-contexto')).toBe(true);
    expect(touched.has('embeddings')).toBe(true);
  });
  it('ids de itens são únicos no currículo', () => {
    const ids = CONCEPTS.flatMap((c) => [
      ...diagItems(c).map((i) => i.id),
      ...c.practice.map((p) => p.id),
    ]);
    expect(new Set(ids).size).toBe(new Set([...ids]).size);
    const diag = CONCEPTS.flatMap((c) => c.diagnostic.map((d) => d.id));
    expect(new Set(diag).size).toBe(diag.length);
  });
  for (const c of CONCEPTS) {
    describe(c.id, () => {
      it('tem título, resumo e ao menos 3 itens de diagnóstico', () => {
        expect(c.title.length).toBeGreaterThan(3);
        expect(c.summary.length).toBeGreaterThan(10);
        expect(c.diagnostic.length).toBeGreaterThanOrEqual(3);
      });
      it('diagnóstico: todo item tem nível e o primeiro servido não é básico', () => {
        expect(c.diagnostic.every((d) => d.level !== undefined)).toBe(true);
        expect(Math.max(...c.diagnostic.map((d) => d.level!))).toBeGreaterThanOrEqual(2);
      });
      it('lição: começa com predict e tem explain e check', () => {
        expect(c.lesson[0]?.kind).toBe('predict');
        expect(c.lesson.some((s) => s.kind === 'explain')).toBe(true);
        expect(c.lesson.some((s) => s.kind === 'check')).toBe(true);
      });
      it('tem 2+ práticas, uma em contexto diferente', () => {
        expect(c.practice.length).toBeGreaterThanOrEqual(2);
        expect(c.practice.some((p) => p.differentContext)).toBe(true);
      });
      it('itens livres têm rubrica e escolhas têm uma correta existente', () => {
        for (const i of diagItems(c)) {
          if (i.kind === 'free') expect(i.rubric.criteria.length).toBeGreaterThan(0);
          else {
            expect(i.options.map((o) => o.id)).toContain(i.correct);
            expect(i.options.length).toBeGreaterThanOrEqual(3);
          }
        }
      });
      it('conceito com lab tem passo lab (lição) e prática com lab do mesmo labId', () => {
        if (!c.labId) return;
        const lab = c.lesson.find((s) => s.kind === 'lab');
        expect(lab && lab.kind === 'lab' && lab.task.labId).toBe(c.labId);
        expect(c.practice.some((p) => p.item.kind === 'lab' && p.item.task.labId === c.labId)).toBe(
          true,
        );
      });
      it('LabTask.check recusa estado vazio e aceita estado válido, sem lançar', () => {
        for (const t of [
          ...c.lesson.flatMap((s) => (s.kind === 'lab' ? [s.task] : [])),
          ...c.practice.flatMap((p) => (p.item.kind === 'lab' ? [p.item.task] : [])),
        ]) {
          expect(t.check(undefined).ok).toBe(false);
          expect(t.check({}).ok).toBe(false);
          expect(t.check(null).ok).toBe(false);
          expect(typeof t.instruction).toBe('string');
        }
      });
    });
  }
  it('rubricas aceitam uma resposta ideal e rejeitam texto vazio', () => {
    const emb = CONCEPTS.find((c) => c.id === 'embeddings')!;
    const item = emb.diagnostic.find((d) => d.kind === 'free');
    if (item?.kind !== 'free') throw new Error('sem item livre');
    expect(
      evaluateRubric(
        'Embeddings capturam o significado, não o termo exato; combino com busca lexical BM25',
        item.rubric,
      ).score,
    ).toBe(1);
    expect(evaluateRubric('', item.rubric).score).toBe(0);
  });
});

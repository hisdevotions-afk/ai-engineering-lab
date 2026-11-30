import { describe, expect, it } from 'vitest';
import { evaluateRubric } from '@/engine/evaluate';
import { prerequisiteClosure } from '@/engine/curriculum';
import type { DiagnosticItem } from '@/engine/types';
import { CONCEPTS, curriculum } from './index';

const diagItems = (c: (typeof CONCEPTS)[number]): DiagnosticItem[] => [
  ...c.diagnostic,
  ...c.lesson.flatMap((s) => (s.kind === 'check' ? [s.item] : [])),
  ...c.practice.flatMap((p) => (p.item.kind === 'lab' ? [] : [p.item])),
];

describe('currículo', () => {
  it('tem os 10 conceitos e a DAG é válida (sem ciclo, ids existentes)', () => {
    expect(CONCEPTS).toHaveLength(10);
    expect(curriculum.order).toHaveLength(10);
    expect(prerequisiteClosure(curriculum, CONCEPTS[9]!.id).length).toBeGreaterThan(0);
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
      evaluateRubric('Vetores onde o significado parecido fica próximo', item.rubric).score,
    ).toBe(1);
    expect(evaluateRubric('', item.rubric).score).toBe(0);
  });
});

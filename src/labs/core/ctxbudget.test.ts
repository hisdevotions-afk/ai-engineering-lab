import { describe, expect, it } from 'vitest';
import { budget, historyAt } from './ctxbudget';

const base = { window: 8000, maxOut: 1500, turns: 20, docs: 3, pinned: false } as const;

describe('ctxbudget', () => {
  it('histórico completo cresce linearmente por turno e o custo acumulado, ao quadrado', () => {
    expect(historyAt(20, 'full', false)).toBe(19 * 500);
    const r = budget({ ...base, strategy: 'full' });
    expect(r.fits).toBe(false);
    expect(r.costRatio).toBe(1);
  });
  it('janela deslizante sem fixar perde as restrições; fixando, preserva', () => {
    expect(budget({ ...base, strategy: 'window' }).constraintsKept).toBe(false);
    expect(budget({ ...base, strategy: 'window', pinned: true }).constraintsKept).toBe(true);
  });
  it('conversa curta não perde nada, mesmo sem fixar', () => {
    expect(budget({ ...base, turns: 3, strategy: 'window' }).constraintsKept).toBe(true);
  });
  it('janela + fixar cabe e custa bem menos que reenviar tudo', () => {
    const r = budget({ ...base, strategy: 'window', pinned: true });
    expect(r.fits).toBe(true);
    expect(r.costRatio).toBeLessThan(0.45);
  });
  it('resumo guarda mais que a janela, mas bem menos que tudo', () => {
    const w = budget({ ...base, strategy: 'window', pinned: true });
    const s = budget({ ...base, strategy: 'summary', pinned: true });
    expect(s.history).toBeGreaterThan(w.history);
    expect(s.costRatio).toBeLessThan(0.6);
  });
});

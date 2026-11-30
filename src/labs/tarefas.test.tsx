// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { curriculum } from '@/content';
import type { LabTask } from '@/engine/types';
import { LabHost } from '@/features/learn/LabHost';

(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

const tarefas: { id: string; task: LabTask }[] = [];
for (const c of curriculum.concepts) {
  c.lesson.forEach(
    (s, i) => s.kind === 'lab' && tarefas.push({ id: `${c.id}/lição ${i + 1}`, task: s.task }),
  );
  for (const p of c.practice)
    if (p.item.kind === 'lab') tarefas.push({ id: `${c.id}/${p.id}`, task: p.item.task });
}

describe('tarefas de laboratório', () => {
  it('existem tarefas para testar', () => {
    expect(tarefas.length).toBeGreaterThanOrEqual(16);
  });
  for (const { id, task } of tarefas) {
    it(`${id}: o lab recém-aberto NÃO cumpre a tarefa sem ação do aluno`, async () => {
      let ok = false;
      render(<LabHost task={task} onOk={() => (ok = true)} />);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 400));
      });
      expect(ok).toBe(false);
    }, 20_000);
  }
});

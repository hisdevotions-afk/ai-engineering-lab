import {
  cid,
  type Concept,
  type DiagnosticItem,
  type LabId,
  type LabTask,
  type Option,
  type PracticeItem,
  type Rubric,
} from '@/engine/types';

/** Alternativa: [texto, concepção errada opcional]. A correta é indicada por índice. */
export type Alt = string | [text: string, misconception: string];

export function choice(
  id: string,
  prompt: string,
  alts: Alt[],
  correctIndex: number,
  explanation: string,
): Extract<DiagnosticItem, { kind: 'choice' }> {
  const options: Option[] = alts.map((a, i) => ({
    id: String.fromCharCode(97 + i),
    text: typeof a === 'string' ? a : a[0],
    misconception: typeof a === 'string' ? undefined : a[1],
  }));
  return {
    id,
    prompt,
    kind: 'choice',
    options,
    correct: String.fromCharCode(97 + correctIndex),
    explanation,
  };
}

export function free(id: string, prompt: string, rubric: Rubric): DiagnosticItem {
  return { id, prompt, kind: 'free', rubric };
}

/** Lê o estado exposto por um lab como objeto simples. */
export function obj(state: unknown): Record<string, unknown> {
  return typeof state === 'object' && state !== null ? (state as Record<string, unknown>) : {};
}

export function labTask(
  labId: LabId,
  instruction: string,
  check: (s: Record<string, unknown>) => { ok: boolean; hint?: string },
  initialState?: unknown,
  insight?: string,
): LabTask {
  return { labId, instruction, initialState, insight, check: (state) => check(obj(state)) };
}

export const practiceChoice = (
  item: Extract<DiagnosticItem, { kind: 'choice' }>,
  context: string,
  differentContext: boolean,
): PracticeItem => ({ id: item.id, context, differentContext, item });

export const practiceFree = (
  item: DiagnosticItem,
  context: string,
  differentContext: boolean,
): PracticeItem => ({
  id: item.id,
  context,
  differentContext,
  item,
});

export const practiceLab = (
  id: string,
  task: LabTask,
  context: string,
  differentContext: boolean,
): PracticeItem => ({
  id,
  context,
  differentContext,
  item: { id, kind: 'lab', task },
});

export const concept = (
  c: Omit<Concept, 'id' | 'prerequisites'> & { id: string; prerequisites?: string[] },
): Concept => ({
  ...c,
  id: cid(c.id),
  prerequisites: (c.prerequisites ?? []).map(cid),
});

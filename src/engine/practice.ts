import type { Curriculum } from './curriculum';
import type { ConceptId, MasteryState, PracticeItem } from './types';

export const REVIEW_DAYS = [1, 3, 7, 14] as const;
const DAY = 86_400_000;

/**
 * Primeiro acerto agenda 1 dia; os seguintes avançam para 3, 7 e 14 — mas só quando o acerto
 * acontece numa revisão vencida (`now >= nextReview`). Acerto antes do prazo não muda o agendamento.
 * Falha volta para 1 dia. `reviewStage` indefinido significa que ainda não há revisão agendada.
 */
export function scheduleReview(m: MasteryState, success: boolean, now: number): MasteryState {
  if (success && m.reviewStage !== undefined && now < m.nextReview) return m;
  const stage = success && m.reviewStage !== undefined ? Math.min(m.reviewStage + 1, 3) : 0;
  return { ...m, reviewStage: stage, nextReview: now + REVIEW_DAYS[stage]! * DAY };
}

export const isDue = (m: MasteryState, now: number) =>
  m.reviewStage !== undefined && m.nextReview <= now;

export interface PracticePick {
  conceptId: ConceptId;
  practice: PracticeItem;
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seleção intercalada: usa conceitos já estudados (presentes em `mastery`), prioriza os com
 * revisão vencida, nunca repete o mesmo conceito em sequência e prefere itens ainda não vistos.
 */
export function pickPractice(
  cur: Curriculum,
  mastery: Record<string, MasteryState>,
  opts: { now: number; count: number; seen?: string[]; seed?: number; onlyDue?: boolean },
): PracticePick[] {
  const rand = rng(opts.seed ?? opts.now);
  const seen = new Set(opts.seen ?? []);
  const studied = Object.values(mastery)
    .filter((m) => cur.byId.has(m.conceptId) && (!opts.onlyDue || isDue(m, opts.now)))
    .sort(
      (a, b) =>
        Number(isDue(b, opts.now)) - Number(isDue(a, opts.now)) || a.nextReview - b.nextReview,
    );
  const pools = studied.map((m) => {
    const items = cur.byId.get(m.conceptId)!.practice.slice();
    items.sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)) || rand() - 0.5);
    return { conceptId: m.conceptId, items };
  });
  const out: PracticePick[] = [];
  let guard = 0;
  while (out.length < opts.count && pools.some((p) => p.items.length) && guard++ < 1000) {
    for (const p of pools) {
      if (out.length >= opts.count) break;
      const item = p.items.shift();
      if (item) out.push({ conceptId: p.conceptId, practice: item });
    }
  }
  return out;
}

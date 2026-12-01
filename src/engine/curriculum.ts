import type { Concept, ConceptId } from './types';

export interface Curriculum {
  concepts: Concept[];
  byId: Map<ConceptId, Concept>;
  /** Ordem topológica global (pré-requisitos primeiro). */
  order: ConceptId[];
}

/** Valida ids e ausência de ciclos; lança Error com mensagem legível. */
export function buildCurriculum(concepts: Concept[]): Curriculum {
  const byId = new Map<ConceptId, Concept>();
  for (const c of concepts) {
    if (byId.has(c.id)) throw new Error(`Conceito duplicado: ${c.id}`);
    byId.set(c.id, c);
  }
  for (const c of concepts) {
    for (const p of c.prerequisites) {
      if (!byId.has(p)) throw new Error(`Pré-requisito inexistente: ${c.id} → ${p}`);
    }
  }
  const order: ConceptId[] = [];
  const state = new Map<ConceptId, 1 | 2>(); // 1 = visitando, 2 = pronto
  const visit = (id: ConceptId, path: ConceptId[]) => {
    const s = state.get(id);
    if (s === 2) return;
    if (s === 1) throw new Error(`Ciclo na DAG: ${[...path, id].join(' → ')}`);
    state.set(id, 1);
    for (const p of byId.get(id)!.prerequisites) visit(p, [...path, id]);
    state.set(id, 2);
    order.push(id);
  };
  for (const c of concepts) visit(c.id, []);
  return { concepts, byId, order };
}

export function getConcept(cur: Curriculum, id: ConceptId): Concept {
  const c = cur.byId.get(id);
  if (!c) throw new Error(`Conceito desconhecido: ${id}`);
  return c;
}

/** Pré-requisitos transitivos (sem incluir o próprio conceito), em ordem topológica. */
export function prerequisiteClosure(cur: Curriculum, id: ConceptId): ConceptId[] {
  const seen = new Set<ConceptId>();
  const walk = (x: ConceptId) => {
    for (const p of getConcept(cur, x).prerequisites) {
      if (!seen.has(p)) {
        seen.add(p);
        walk(p);
      }
    }
  };
  walk(id);
  return cur.order.filter((c) => seen.has(c));
}

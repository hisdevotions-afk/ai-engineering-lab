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
  const cur = { concepts, byId, order };
  validatePropositions(cur);
  return cur;
}

/**
 * Proposições têm id único no currículo. Uma cadeia conclui uma ideia do próprio conceito a partir de
 * ideias dele ou dos seus pré-requisitos, sem ciclo: o grafo sobe dos fundamentos para o derivado.
 */
function validatePropositions(cur: Curriculum) {
  const owner = new Map<string, ConceptId>();
  for (const c of cur.concepts)
    for (const p of c.propositions ?? []) {
      if (owner.has(p.id)) throw new Error(`Proposição duplicada: ${p.id}`);
      owner.set(p.id, c.id);
    }
  const premisesOf = new Map<string, string[]>();
  for (const c of cur.concepts) {
    const reach = new Set([c.id, ...prerequisiteClosure(cur, c.id)]);
    for (const ch of c.chains ?? []) {
      const where = `${c.id}: ${ch.premises.join(' + ')} ⇒ ${ch.conclusion}`;
      if (owner.get(ch.conclusion) !== c.id)
        throw new Error(`Cadeia conclui ideia de outro conceito (${where})`);
      if (ch.premises.length === 0) throw new Error(`Cadeia sem premissa (${where})`);
      for (const p of ch.premises) {
        const o = owner.get(p);
        if (!o) throw new Error(`Premissa inexistente: ${p} (${where})`);
        if (!reach.has(o)) throw new Error(`Premissa fora dos pré-requisitos: ${p} (${where})`);
        if (p === ch.conclusion) throw new Error(`Cadeia circular (${where})`);
      }
      premisesOf.set(ch.conclusion, [...(premisesOf.get(ch.conclusion) ?? []), ...ch.premises]);
    }
  }
  derivationDepth(premisesOf, [...owner.keys()]);
}

/**
 * Profundidade de derivação: 0 para quem não é concluído por cadeia nenhuma (fundamento), senão
 * 1 + a maior profundidade das premissas. Lança em ciclo.
 */
export function derivationDepth(
  premisesOf: ReadonlyMap<string, readonly string[]>,
  ids: readonly string[],
): Map<string, number> {
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const walk = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) throw new Error(`Ciclo de derivação em ${id}`);
    visiting.add(id);
    const ps = premisesOf.get(id) ?? [];
    const d = ps.length ? 1 + Math.max(...ps.map(walk)) : 0;
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };
  ids.forEach(walk);
  return depth;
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

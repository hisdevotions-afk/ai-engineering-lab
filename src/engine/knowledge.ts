import type { Curriculum } from './curriculum';
import type { ConceptId, KnowledgeEdge, KnowledgeNode } from './types';

export interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
}

export const emptyGraph = (): KnowledgeGraph => ({ nodes: [], edges: [] });
export const conceptNodeId = (id: ConceptId) => `concept:${id}`;

/** Garante o nó do conceito (e, se já existir no currículo, arestas de pré-requisito). */
export function ensureConcept(
  g: KnowledgeGraph,
  cur: Curriculum,
  id: ConceptId,
  sessionId: string,
  now: number,
): KnowledgeGraph {
  const concept = cur.byId.get(id);
  if (!concept) return g;
  let out = g;
  const add = (cid: ConceptId) => {
    if (out.nodes.some((n) => n.id === conceptNodeId(cid))) return;
    out = {
      ...out,
      nodes: [
        ...out.nodes,
        {
          id: conceptNodeId(cid),
          kind: 'concept',
          label: cur.byId.get(cid)!.title,
          conceptId: cid,
          createdAt: now,
          sessionId,
        },
      ],
    };
  };
  add(id);
  for (const p of concept.prerequisites) {
    add(p);
    const exists = out.edges.some(
      (e) => e.from === conceptNodeId(p) && e.to === conceptNodeId(id) && e.kind === 'prerequisite',
    );
    if (!exists)
      out = {
        ...out,
        edges: [
          ...out.edges,
          { from: conceptNodeId(p), to: conceptNodeId(id), kind: 'prerequisite' },
        ],
      };
  }
  return out;
}

export interface ClaimInput {
  conceptId: ConceptId;
  label: string;
  reasoning?: string;
  kind?: KnowledgeEdge['kind'];
  sessionId: string;
  now: number;
}

/** Adiciona uma afirmação do aluno ligada ao conceito. Ignora duplicatas exatas. */
export function addClaim(g: KnowledgeGraph, cur: Curriculum, c: ClaimInput): KnowledgeGraph {
  const label = c.label.trim();
  if (!label) return g;
  const base = ensureConcept(g, cur, c.conceptId, c.sessionId, c.now);
  if (
    base.nodes.some((n) => n.kind === 'claim' && n.conceptId === c.conceptId && n.label === label)
  )
    return base;
  const id = `claim:${c.conceptId}:${base.nodes.filter((n) => n.kind === 'claim').length + 1}`;
  return {
    nodes: [
      ...base.nodes,
      {
        id,
        kind: 'claim',
        label,
        conceptId: c.conceptId,
        createdAt: c.now,
        sessionId: c.sessionId,
      },
    ],
    edges: [
      ...base.edges,
      {
        from: id,
        to: conceptNodeId(c.conceptId),
        kind: c.kind ?? 'supports',
        reasoning: c.reasoning,
      },
    ],
  };
}

export const excerpt = (s: string, max = 140) => {
  const t = s.trim().replace(/\s+/g, ' ');
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

import { derivationDepth, type Curriculum } from './curriculum';
import { FRAGILE_CAP, isMastered } from './mastery';
import type { Finding } from './measure';
import type {
  Chain,
  ConceptId,
  KnowledgeEdge,
  KnowledgeNode,
  MasteryState,
  Plan,
  Proposition,
} from './types';

/** Procedência de uma ideia no grafo: a lição que a ensinou. */
export interface Learned {
  id: string;
  conceptId: ConceptId;
  sessionId: string;
  at: number;
}

export interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
  /** Ideias já ensinadas; o texto vive no currículo, aqui só a procedência. */
  learned: Learned[];
}

export const emptyGraph = (): KnowledgeGraph => ({ nodes: [], edges: [], learned: [] });

/** Registra as ideias que a lição do conceito ensina. Idempotente. */
export function learnConcept(
  g: KnowledgeGraph,
  cur: Curriculum,
  conceptId: ConceptId,
  sessionId: string,
  now: number,
): KnowledgeGraph {
  const have = new Set(g.learned.map((l) => l.id));
  const fresh = (cur.byId.get(conceptId)?.propositions ?? [])
    .filter((p) => !have.has(p.id))
    .map((p) => ({ id: p.id, conceptId, sessionId, at: now }));
  return fresh.length ? { ...g, learned: [...g.learned, ...fresh] } : g;
}

export interface IdeaView {
  ideas: (Proposition & Learned & { depth: number })[];
  /** Só as cadeias cujas premissas e conclusão já foram ensinadas. */
  chains: (Chain & { conceptId: ConceptId })[];
}

/**
 * Projeção das ideias ensinadas para leitura: texto do currículo, procedência do aluno e a
 * profundidade de derivação dentro do que ele já tem (fundamentos em 0).
 */
export function ideaView(cur: Curriculum, g: KnowledgeGraph): IdeaView {
  const text = new Map<string, Proposition>();
  for (const c of cur.concepts) for (const p of c.propositions ?? []) text.set(p.id, p);
  const learned = g.learned.filter((l) => text.has(l.id));
  const have = new Set(learned.map((l) => l.id));
  const chains = cur.concepts.flatMap((c) =>
    (c.chains ?? [])
      .filter((ch) => have.has(ch.conclusion) && ch.premises.every((p) => have.has(p)))
      .map((ch) => ({ ...ch, conceptId: c.id })),
  );
  const premisesOf = new Map<string, string[]>();
  for (const ch of chains)
    premisesOf.set(ch.conclusion, [...(premisesOf.get(ch.conclusion) ?? []), ...ch.premises]);
  const depth = derivationDepth(premisesOf, [...have]);
  return {
    ideas: learned.map((l) => ({ ...text.get(l.id)!, ...l, depth: depth.get(l.id) ?? 0 })),
    chains,
  };
}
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
    ...base,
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

/** dominado: verde · estudando: amarelo · fraco: vermelho · fora: ainda não tocado. */
export type ConceptStatus = 'dominado' | 'estudando' | 'fraco' | 'fora';

/**
 * Domínio vence tudo, porque o pKnown já incorpora os erros passados. Fraco é o que foi
 * praticado e ficou abaixo do teto de frágil, ou onde o diagnóstico achou concepção errada.
 * Estudando é o que está no plano (ou é o objetivo) e ainda não foi dominado.
 */
export function conceptStatus(
  id: ConceptId,
  mastery: Record<string, MasteryState | undefined>,
  findings: Record<string, Finding | undefined>,
  plan: Plan | undefined,
  goal: ConceptId | undefined,
): ConceptStatus {
  const m = mastery[id];
  if (m && isMastered(m.pKnown)) return 'dominado';
  if ((m && m.attempts > 0 && m.pKnown < FRAGILE_CAP) || findings[id]?.misconceptions.length)
    return 'fraco';
  if (id === goal || plan?.steps.includes(id)) return 'estudando';
  return 'fora';
}

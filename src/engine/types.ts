// Contratos do motor pedagógico — fonte da verdade (ver docs/ARQUITETURA.md).
// TS puro: não importar React.

export type ConceptId = string & { __brand: 'ConceptId' };
export const cid = (s: string) => s as ConceptId;

export type LabId =
  'embeddings' | 'vector-search' | 'chunking' | 'rag-builder' | 'agents-eval' | 'context-budget';
export const LAB_IDS: readonly LabId[] = [
  'embeddings',
  'vector-search',
  'chunking',
  'rag-builder',
  'agents-eval',
  'context-budget',
];

export interface Option {
  id: string;
  text: string;
  /** Concepção errada associada a esta alternativa, se houver. */
  misconception?: string;
}

export interface Rubric {
  criteria: { id: string; description: string; keywords: string[][]; weight: number }[];
  misconceptions?: { pattern: string[]; feedback: string }[];
}

/** Dificuldade do item de diagnóstico: 1 reconhecer/definir, 2 aplicar a um caso, 3 diagnosticar ou ponderar trade-offs. */
export type Level = 1 | 2 | 3;

export type DiagnosticItem =
  | {
      id: string;
      level?: Level;
      prompt: string;
      kind: 'choice';
      options: Option[];
      correct: string;
      explanation?: string;
    }
  | { id: string; level?: Level; prompt: string; kind: 'free'; rubric: Rubric };

export type VisualRef =
  | { kind: 'lab'; labId: LabId }
  | { kind: 'image'; src: string; alt: string }
  /** cena animada desenhada pelo app (ver features/learn/scenes) */
  | { kind: 'scene'; id: 'rag-pipeline' };

export interface LabTask {
  labId: LabId;
  instruction: string;
  initialState?: unknown;
  /** Recebe o estado exposto pelo lab via onStateChange. */
  check: (state: unknown) => { ok: boolean; hint?: string };
  /** O que cumprir a tarefa demonstra; vira afirmação no grafo do aluno. Sem isto, nada é gravado. */
  insight?: string;
}

export type LessonStep =
  | { kind: 'predict'; prompt: string; options?: Option[]; reveal: string }
  | { kind: 'explain'; markdown: string; altMarkdown?: string; visual?: VisualRef }
  | { kind: 'check'; item: DiagnosticItem }
  | { kind: 'lab'; task: LabTask };

export interface PracticeItem {
  id: string;
  /** Contexto do problema (ex.: "suporte ao cliente", "jurídico"). */
  context: string;
  differentContext: boolean;
  item: DiagnosticItem | { id: string; kind: 'lab'; task: LabTask };
  /** Dicas próprias, da mais barata à que entrega mais; sem elas vale a escada padrão. */
  hints?: string[];
}

/** Procedência de um conceito gerado por LLM (modo aberto). Conceitos do núcleo não têm origem. */
export interface Origin {
  kind: 'open';
  topic: string;
  model: string;
  generatedAt: number;
  /** Resultado da auditoria automática: `clean` sem ressalvas, `flagged` com ressalvas, `skipped` se falhou. */
  audit: { status: 'clean' | 'flagged' | 'skipped'; notes: AuditNote[] };
  /** Afirmações de que o próprio modelo não tinha certeza. */
  uncertain: string[];
}

export interface AuditNote {
  where: string;
  severity: 'warn' | 'error';
  text: string;
}

/**
 * Uma ideia verdadeira sobre o mundo, autossuficiente: nunca sobre o aluno. Uma concepção errada
 * entra como a sua correção.
 */
export interface Proposition {
  /** Global no currículo; cadeias de outros conceitos citam por este id. */
  id: string;
  /** Rótulo curto, o termo que a área usa. */
  name: string;
  statement: string;
}

/** Premissas usadas JUNTAS implicam a conclusão; razões independentes são cadeias separadas. */
export interface Chain {
  premises: string[];
  conclusion: string;
}

export interface Concept {
  id: ConceptId;
  title: string;
  summary: string;
  prerequisites: ConceptId[];
  diagnostic: DiagnosticItem[];
  lesson: LessonStep[];
  practice: PracticeItem[];
  labId?: LabId;
  origin?: Origin;
  /** As ideias que a lição instala. */
  propositions?: Proposition[];
  /** Como elas derivam umas das outras; premissas podem vir dos pré-requisitos. */
  chains?: Chain[];
}

export interface Evaluation {
  score: number;
  met: string[];
  missed: string[];
  feedback: string;
  misconception?: string;
  /** `self`: a rubrica recusou e o aluno confirmou, comparando com os critérios, que a resposta os cobre. */
  source: 'rubric' | 'llm' | 'self';
  /** Texto livre avaliado por palavras-chave: pode reprovar uma resposta certa com outras palavras. */
  approximate?: boolean;
  /** Havia um LLM configurado, mas ele falhou ou devolveu formato inválido; valeu a rubrica. */
  judgeFailed?: boolean;
}

export interface MasteryState {
  conceptId: ConceptId;
  pKnown: number;
  attempts: number;
  lastSeen: number;
  nextReview: number;
  /** Estágio da revisão espaçada (0..3 → 1, 3, 7, 14 dias). Extensão opcional do contrato. */
  reviewStage?: number;
}

export interface KnowledgeNode {
  id: string;
  kind: 'concept' | 'claim';
  label: string;
  conceptId?: ConceptId;
  createdAt: number;
  sessionId: string;
}

export interface KnowledgeEdge {
  from: string;
  to: string;
  kind: 'prerequisite' | 'supports' | 'contrasts' | 'applies';
  reasoning?: string;
}

export interface Plan {
  goal: ConceptId;
  steps: ConceptId[];
  rationale: Record<ConceptId, string>;
  /** Pré-requisitos dados como sabidos por dedução, sem pergunta própria: confira antes de construir. */
  assumed?: ConceptId[];
  acceptedAt?: number;
}

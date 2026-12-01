import type { ToolName } from '../core/agent';
import type { GeneratorKind } from '../core/evalbench';
import type { Retriever } from '../core/rag';

/** Estado exposto pelo lab Agentes e avaliação via onStateChange. */
export interface AgentsEvalState {
  /** passos do agente executados até agora */
  steps: number;
  /** ferramentas usadas, na ordem (com repetição) */
  tools: ToolName[];
  /** resposta final do agente ('' enquanto não terminou) */
  finalAnswer: string;
  /** média da bancada de avaliação (0–1) na configuração atual */
  precisionAtK: number;
  recallAtK: number;
  faithfulness: number;
  /** configuração da bancada */
  k: number;
  retriever: Retriever;
  generator: GeneratorKind;
  taskId: string;
}
export interface AgentsEvalInitial {
  taskId?: string;
  k?: number;
  retriever?: Retriever;
  generator?: GeneratorKind;
}

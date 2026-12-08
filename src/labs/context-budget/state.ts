import type { HistoryStrategy } from '../core/ctxbudget';

/** Estado exposto pelo lab Orçamento de contexto via onStateChange. */
export interface ContextBudgetState {
  window: number;
  maxOut: number;
  turns: number;
  docs: number;
  strategy: HistoryStrategy;
  pinned: boolean;
  /** entrada + saída reservada */
  total: number;
  fits: boolean;
  constraintsKept: boolean;
  /** histórico reenviado ao longo da conversa em relação a reenviar tudo (0–1) */
  costRatio: number;
}
export type ContextBudgetInitial = Partial<
  Pick<ContextBudgetState, 'window' | 'maxOut' | 'turns' | 'docs' | 'strategy' | 'pinned'>
>;

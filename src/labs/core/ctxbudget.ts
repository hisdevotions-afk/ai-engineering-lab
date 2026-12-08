/** Aritmética do orçamento de contexto (TS puro): o aluno pode ler e conferir cada conta. */
export type HistoryStrategy = 'full' | 'window' | 'summary';

export const SYSTEM_TOKENS = 600; // instruções fixas (prefixo estável)
export const TURN_TOKENS = 500; // pergunta + resposta de cada turno
export const DOC_TOKENS = 700; // um trecho recuperado
export const QUESTION_TOKENS = 50;
export const PIN_TOKENS = 150; // restrições do usuário fixadas no prompt
export const KEEP_TURNS = 4; // turnos recentes que sobrevivem na janela deslizante e no resumo
export const SUMMARY_RATIO = 0.1; // o resumo guarda ~10% do que resume

export interface BudgetInput {
  window: number;
  maxOut: number;
  turns: number;
  docs: number;
  strategy: HistoryStrategy;
  /** fixa as restrições do usuário fora do histórico, a salvo de corte ou resumo */
  pinned: boolean;
}

export interface BudgetResult {
  system: number;
  history: number;
  docs: number;
  question: number;
  input: number;
  /** entrada + saída reservada */
  total: number;
  fits: boolean;
  /** quanto passa da janela (0 se cabe) */
  overflow: number;
  /** as restrições do usuário ainda estão no prompt? */
  constraintsKept: boolean;
  /** soma da entrada cobrada em todos os turnos da conversa */
  cumulativeInput: number;
  /** histórico reenviado ao longo da conversa, em relação a reenviar tudo (1 = custo cheio) */
  costRatio: number;
  /** fatia do prompt que é prefixo estável (cacheável) */
  prefixShare: number;
}

/** Tokens de histórico quando a requisição é a do turno `turn` (turn - 1 turnos anteriores). */
export function historyAt(turn: number, strategy: HistoryStrategy, pinned: boolean): number {
  const prev = Math.max(0, turn - 1);
  const pin = pinned ? PIN_TOKENS : 0;
  if (strategy === 'full') return prev * TURN_TOKENS;
  const recent = Math.min(prev, KEEP_TURNS);
  const old = prev - recent;
  const base = recent * TURN_TOKENS + pin;
  return strategy === 'window' ? base : base + Math.round(old * TURN_TOKENS * SUMMARY_RATIO);
}

function inputAt(i: BudgetInput, turn: number): number {
  return (
    SYSTEM_TOKENS + historyAt(turn, i.strategy, i.pinned) + i.docs * DOC_TOKENS + QUESTION_TOKENS
  );
}

export function budget(i: BudgetInput): BudgetResult {
  const history = historyAt(i.turns, i.strategy, i.pinned);
  const docs = i.docs * DOC_TOKENS;
  const input = SYSTEM_TOKENS + history + docs + QUESTION_TOKENS;
  const total = input + i.maxOut;
  let cumulative = 0;
  let histSum = 0;
  let histFull = 0;
  for (let t = 1; t <= i.turns; t++) {
    cumulative += inputAt(i, t);
    histSum += historyAt(t, i.strategy, i.pinned);
    histFull += historyAt(t, 'full', false);
  }
  const trimmed = i.strategy !== 'full' && i.turns - 1 > KEEP_TURNS;
  return {
    system: SYSTEM_TOKENS,
    history,
    docs,
    question: QUESTION_TOKENS,
    input,
    total,
    fits: total <= i.window,
    overflow: Math.max(0, total - i.window),
    constraintsKept: !trimmed || i.pinned,
    cumulativeInput: cumulative,
    costRatio: histFull === 0 ? 1 : histSum / histFull,
    prefixShare: input === 0 ? 0 : SYSTEM_TOKENS / input,
  };
}

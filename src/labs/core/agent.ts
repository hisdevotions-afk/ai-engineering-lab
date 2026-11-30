import { bm25Search, buildBm25 } from './bm25';
import { KB_DOCS } from './kb';

/** Calculadora segura: só números, + - * / ( ) e vírgula/ponto decimal. */
export function calculate(expr: string): number {
  const src = expr.replace(/,/g, '.').replace(/\s+/g, '').replace(/%/g, '/100');
  if (!/^[0-9+\-*/().]+$/.test(src)) throw new Error('expressão inválida');
  let i = 0;
  const peek = () => src[i];
  const number = (): number => {
    if (peek() === '(') {
      i++;
      const v = sum();
      if (peek() !== ')') throw new Error('parêntese não fechado');
      i++;
      return v;
    }
    if (peek() === '-') {
      i++;
      return -number();
    }
    const m = /^[0-9]*\.?[0-9]+/.exec(src.slice(i));
    if (!m) throw new Error('número esperado');
    i += m[0].length;
    return parseFloat(m[0]);
  };
  const product = (): number => {
    let v = number();
    while (peek() === '*' || peek() === '/') {
      const op = src[i++];
      const r = number();
      if (op === '/' && r === 0) throw new Error('divisão por zero');
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (peek() === '+' || peek() === '-') v = src[i++] === '+' ? v + product() : v - product();
    return v;
  };
  const out = sum();
  if (i !== src.length) throw new Error('expressão inválida');
  return Math.round(out * 1e6) / 1e6;
}

export type ToolName = 'calculadora' | 'buscar';
export interface AgentStep {
  thought: string;
  action: { tool: ToolName; input: string } | null;
  observation: string | null;
}
export interface AgentRun {
  steps: AgentStep[];
  finalAnswer: string;
  done: boolean;
}

const index = buildBm25(KB_DOCS);
export function runTool(tool: ToolName, input: string): string {
  if (tool === 'calculadora') {
    try {
      return String(calculate(input));
    } catch (e) {
      return `Erro: ${(e as Error).message}`;
    }
  }
  const hits = bm25Search(index, input, 2);
  if (!hits.length) return 'Nenhum documento encontrado.';
  return hits.map((h) => KB_DOCS.find((d) => d.id === h.id)!.text).join(' | ');
}

export interface AgentTask {
  id: string;
  question: string;
  /** Roteiro do agente SIMULADO: o raciocínio é fixo, mas as ferramentas executam de verdade. */
  script: { thought: string; tool?: ToolName; input?: string }[];
  finalize: (observations: string[]) => string;
}

const brl = (n: string) =>
  Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const AGENT_TASKS: AgentTask[] = [
  {
    id: 'a1',
    question:
      'Comprei 3 camisetas de R$ 49,90 e vou pagar no Pix. Quanto fica o total e o frete é grátis?',
    script: [
      {
        thought:
          'Preciso do total das camisetas com o desconto do Pix. Primeiro confirmo qual é o desconto.',
        tool: 'buscar',
        input: 'desconto Pix',
      },
      {
        thought: 'O Pix tem 5% de desconto. Agora calculo 3 × 49,90 com 5% a menos.',
        tool: 'calculadora',
        input: '3*49,90*(1-5%)',
      },
      {
        thought: 'Falta saber a regra do frete grátis para comparar com o total.',
        tool: 'buscar',
        input: 'frete grátis compras acima',
      },
      { thought: 'Já tenho tudo: o total e a regra de frete. Posso responder.' },
    ],
    finalize: (o) => {
      const total = Number(o[1]);
      return `O total no Pix é ${brl(String(total))}. O frete grátis vale para compras acima de R$ 199,00, então ${total > 199 ? 'o frete é grátis' : 'o frete não é grátis'}.`;
    },
  },
  {
    id: 'a2',
    question:
      'Quantos pontos de fidelidade ganho em uma compra de R$ 250 e quanto desconto isso vale?',
    script: [
      {
        thought: 'Preciso da regra de pontos do programa de fidelidade.',
        tool: 'buscar',
        input: 'pontos fidelidade',
      },
      {
        thought:
          'Cada R$ 1,00 vale 1 ponto, logo R$ 250 rendem 250 pontos. Cada 100 pontos valem R$ 5,00: calculo o desconto.',
        tool: 'calculadora',
        input: '250/100*5',
      },
      { thought: 'Tenho a resposta.' },
    ],
    finalize: (o) =>
      `Você ganha 250 pontos, que valem ${brl(o[1] ?? '0')} de desconto na próxima compra.`,
  },
  {
    id: 'a3',
    question: 'Meu pedido atrasou. Até que horas posso falar com o atendimento hoje, sábado?',
    script: [
      {
        thought:
          'Vou buscar o horário de atendimento, mas escrevi “hoje” — a busca pode não achar.',
        tool: 'buscar',
        input: 'hoje',
      },
      {
        thought:
          'A busca ficou vaga e não ajudou. Vou reformular com os termos do problema: horário de atendimento no sábado.',
        tool: 'buscar',
        input: 'atendimento sábado horário',
      },
      { thought: 'Achei: aos sábados é só por chat, das 9h às 13h. Posso responder.' },
    ],
    finalize: () => 'Aos sábados o atendimento é somente por chat, das 9h às 13h.',
  },
];

/** Executa N passos do roteiro (todos, se `upTo` for omitido). */
export function runAgent(task: AgentTask, upTo = task.script.length): AgentRun {
  const steps: AgentStep[] = [];
  const obs: string[] = [];
  for (const s of task.script.slice(0, upTo)) {
    if (s.tool && s.input !== undefined) {
      const observation = runTool(s.tool, s.input);
      obs.push(observation);
      steps.push({ thought: s.thought, action: { tool: s.tool, input: s.input }, observation });
    } else steps.push({ thought: s.thought, action: null, observation: null });
  }
  const done = upTo >= task.script.length;
  return { steps, done, finalAnswer: done ? task.finalize(obs) : '' };
}

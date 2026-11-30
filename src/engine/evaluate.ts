import type { DiagnosticItem, Evaluation, Rubric } from './types';

export const PASS_SCORE = 0.6;

const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

const has = (text: string, kw: string) => text.includes(norm(kw));

/** Rubrica determinística: cada critério exige ao menos um termo de CADA grupo de keywords. */
export function evaluateRubric(answer: string, rubric: Rubric): Evaluation {
  const text = norm(answer);
  const met: string[] = [];
  const missed: string[] = [];
  let got = 0;
  let total = 0;
  for (const c of rubric.criteria) {
    total += c.weight;
    const ok = c.keywords.every((group) => group.some((k) => has(text, k)));
    if (ok) {
      met.push(c.description);
      got += c.weight;
    } else missed.push(c.description);
  }
  const score = total === 0 ? 0 : got / total;
  const mis = rubric.misconceptions?.find((m) => m.pattern.every((k) => has(text, k)));
  let feedback: string;
  if (mis) feedback = mis.feedback;
  else if (score >= PASS_SCORE)
    feedback = missed.length
      ? `Bom raciocínio. Para completar, falta: ${missed.join('; ')}.`
      : 'Raciocínio completo.';
  else feedback = `Ainda faltam ideias importantes: ${missed.join('; ')}.`;
  const passed = score >= PASS_SCORE && !mis;
  return {
    score: passed ? score : mis ? Math.min(score, PASS_SCORE - 0.01) : score,
    met,
    missed,
    feedback,
    misconception: mis?.feedback,
    source: 'rubric',
  };
}

export function evaluateChoice(
  item: Extract<DiagnosticItem, { kind: 'choice' }>,
  optionId: string,
): Evaluation {
  const ok = optionId === item.correct;
  const opt = item.options.find((o) => o.id === optionId);
  return {
    score: ok ? 1 : 0,
    met: ok ? ['Alternativa correta'] : [],
    missed: ok ? [] : ['Alternativa correta'],
    feedback: ok
      ? (item.explanation ?? 'Correto.')
      : (opt?.misconception ?? item.explanation ?? 'Não é essa. Releia o enunciado com calma.'),
    misconception: ok ? undefined : opt?.misconception,
    source: 'rubric',
  };
}

export const isPassing = (e: Evaluation) => e.score >= PASS_SCORE && !e.misconception;

/** Juiz de LLM injetado (o motor não conhece rede): recebe o prompt e devolve texto. */
export type LlmJudge = (prompt: string) => Promise<string>;

export function buildJudgePrompt(question: string, answer: string, rubric: Rubric): string {
  return [
    'Você avalia o RACIOCÍNIO de um aluno de AI Engineering, em português.',
    `Pergunta: ${question}`,
    `Resposta do aluno: ${answer}`,
    'Critérios:',
    ...rubric.criteria.map((c) => `- (${c.id}, peso ${c.weight}) ${c.description}`),
    'Responda SOMENTE com JSON: {"met":["id"],"feedback":"texto curto em PT-BR","misconception":"opcional"}',
  ].join('\n');
}

/** Usa o LLM quando houver juiz; qualquer falha cai na rubrica determinística. */
export async function evaluateFree(
  question: string,
  answer: string,
  rubric: Rubric,
  judge?: LlmJudge,
): Promise<Evaluation> {
  const base = evaluateRubric(answer, rubric);
  if (!judge || answer.trim().length === 0) return base;
  try {
    const raw = await judge(buildJudgePrompt(question, answer, rubric));
    const json = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as {
      met?: unknown;
      feedback?: unknown;
      misconception?: unknown;
    };
    if (!Array.isArray(json.met) || typeof json.feedback !== 'string') return base;
    const ids = new Set(json.met.filter((x): x is string => typeof x === 'string'));
    const total = rubric.criteria.reduce((s, c) => s + c.weight, 0);
    const got = rubric.criteria.filter((c) => ids.has(c.id)).reduce((s, c) => s + c.weight, 0);
    const misconception =
      typeof json.misconception === 'string' && json.misconception ? json.misconception : undefined;
    return {
      score: total ? got / total : 0,
      met: rubric.criteria.filter((c) => ids.has(c.id)).map((c) => c.description),
      missed: rubric.criteria.filter((c) => !ids.has(c.id)).map((c) => c.description),
      feedback: json.feedback,
      misconception,
      source: 'llm',
    };
  } catch {
    return base;
  }
}

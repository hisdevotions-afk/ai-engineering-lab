import { KB_DOCS, KB_QUESTIONS, type KbQuestion } from './kb';
import { faithfulness, mean, precisionAtK, recallAtK, reciprocalRank } from './metrics';
import { runRag, type RagConfig } from './rag';

export type GeneratorKind = 'fiel' | 'inventa';
/** Frase sem apoio nos documentos, usada para demonstrar queda de fidelidade (alucinação). */
export const HALLUCINATION = 'Além disso, a loja oferece reembolso em dobro em qualquer situação.';

export interface BenchRow {
  question: KbQuestion;
  /** documentos recuperados (ids sem o sufixo #n, sem repetição, em ordem) */
  docs: string[];
  precision: number;
  recall: number;
  mrr: number;
  faithfulness: number;
  answer: string;
  /** a resposta contém a frase esperada? */
  correct: boolean;
}
export interface BenchResult {
  rows: BenchRow[];
  precision: number;
  recall: number;
  mrr: number;
  faithfulness: number;
  accuracy: number;
}

export function runBench(cfg: RagConfig, generator: GeneratorKind = 'fiel'): BenchResult {
  const rows = KB_QUESTIONS.map((q): BenchRow => {
    const t = runRag(KB_DOCS, q.question, cfg);
    // precision@k é medida por chunk entregue (k chunks → quantos vêm de um documento relevante);
    // recall e MRR olham os documentos distintos.
    const chunkDocs = t.finalIds.map((id) => id.split('#')[0]!);
    const docs = [...new Set(chunkDocs)];
    const context = t.finalIds.map((id) => t.chunks.find((c) => c.id === id)?.text ?? '').join(' ');
    const answer = generator === 'inventa' ? `${t.answer} ${HALLUCINATION}` : t.answer;
    return {
      question: q,
      docs,
      precision: precisionAtK(chunkDocs, q.relevant, cfg.topK),
      recall: recallAtK(docs, q.relevant, cfg.topK),
      mrr: reciprocalRank(docs, q.relevant),
      faithfulness: faithfulness(answer, context),
      answer,
      correct: context.includes(q.expected) && answer.includes(q.expected),
    };
  });
  return {
    rows,
    precision: mean(rows.map((r) => r.precision)),
    recall: mean(rows.map((r) => r.recall)),
    mrr: mean(rows.map((r) => r.mrr)),
    faithfulness: mean(rows.map((r) => r.faithfulness)),
    accuracy: mean(rows.map((r) => (r.correct ? 1 : 0))),
  };
}

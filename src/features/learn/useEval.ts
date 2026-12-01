import { useCallback, useMemo } from 'react';
import { evaluateChoice, evaluateDontKnow, evaluateFree } from '@/engine/evaluate';
import type { DiagnosticItem, Evaluation } from '@/engine/types';
import { makeJudge } from '@/llm/adapter';
import { useSettings } from '@/store/settings';
import type { Submission } from './Question';

/** Avalia uma resposta: escolha é exata; texto livre usa o LLM se houver, senão a rubrica. */
export function useEvaluate() {
  const llm = useSettings((s) => s.llm);
  const judge = useMemo(() => makeJudge(llm), [llm]);
  return useCallback(
    async (item: DiagnosticItem, s: Submission): Promise<Evaluation> => {
      if (s.dontKnow) return evaluateDontKnow(item);
      return item.kind === 'choice'
        ? evaluateChoice(item, s.optionId ?? '')
        : evaluateFree(item.prompt, s.answer, item.rubric, judge);
    },
    [judge],
  );
}

import { useCallback, useMemo } from 'react';
import { evaluateChoice, evaluateDontKnow, evaluateFree } from '@/engine/evaluate';
import type { DiagnosticItem, Evaluation } from '@/engine/types';
import { effectiveEngine, makeEngineJudge } from '@/llm/engine';
import { useSettings } from '@/store/settings';
import type { Submission } from './Question';

/** Avalia uma resposta: escolha é exata; texto livre usa o LLM se houver, senão a rubrica. */
export function useEvaluate() {
  const llm = useSettings((s) => s.llm);
  const stored = useSettings((s) => s.engine);
  const judge = useMemo(() => makeEngineJudge(effectiveEngine(stored, llm), llm), [llm, stored]);
  return useCallback(
    async (item: DiagnosticItem, s: Submission, reading?: string[]): Promise<Evaluation> => {
      if (s.dontKnow) return evaluateDontKnow(item);
      return item.kind === 'choice'
        ? evaluateChoice(item, s.optionId ?? '')
        : evaluateFree(item.prompt, s.answer, item.rubric, judge, reading);
    },
    [judge],
  );
}

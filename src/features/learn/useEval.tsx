import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  acceptSelfCheck,
  canSelfCheck,
  evaluateChoice,
  evaluateDontKnow,
  evaluateFree,
} from '@/engine/evaluate';
import type { DiagnosticItem, Evaluation } from '@/engine/types';
import { effectiveEngine, makeEngineJudge } from '@/llm/engine';
import { useSettings } from '@/store/settings';
import { btn, btnGhost, Callout } from './parts';
import type { Submission } from './Question';

/**
 * Avalia uma resposta: escolha é exata; texto livre usa o LLM se houver, senão a rubrica.
 * Quando a rubrica recusa por falta de palavras-chave, a promessa espera o aluno conferir a
 * própria resposta com os critérios (`selfCheck` é o painel que a página precisa renderizar).
 */
export function useEvaluate() {
  const llm = useSettings((s) => s.llm);
  const stored = useSettings((s) => s.engine);
  const judge = useMemo(() => makeEngineJudge(effectiveEngine(stored, llm), llm), [llm, stored]);
  const [pending, setPending] = useState<{ ev: Evaluation; done: (e: Evaluation) => void }>();
  const evaluate = useCallback(
    async (item: DiagnosticItem, s: Submission, reading?: string[]): Promise<Evaluation> => {
      if (s.dontKnow) return evaluateDontKnow(item);
      if (item.kind === 'choice') return evaluateChoice(item, s.optionId ?? '');
      const ev = await evaluateFree(item.prompt, s.answer, item.rubric, judge, reading);
      if (!canSelfCheck(ev, s.answer)) return ev;
      return new Promise<Evaluation>((resolve) =>
        setPending({
          ev,
          done: (e) => {
            setPending(undefined);
            resolve(e);
          },
        }),
      );
    },
    [judge],
  );
  const selfCheck = pending ? (
    <Callout tone="warn" title="A correção automática não reconheceu sua resposta">
      <p>
        Ela procura palavras-chave e pode recusar uma resposta certa escrita de outro jeito. Releia
        o que você escreveu: ela cobre estes pontos?
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {pending.ev.missed.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={btn} onClick={() => pending.done(acceptSelfCheck(pending.ev))}>
          Sim, minha resposta cobre isso
        </button>
        <button className={btnGhost} onClick={() => pending.done(pending.ev)}>
          Não, ver a correção
        </button>
      </div>
      <p className="mt-2 text-xs text-fg-muted">
        Com um modelo de IA em{' '}
        <Link to="/config" className="underline">
          Configurações
        </Link>{' '}
        (Ollama roda grátis no seu computador), a correção entende paráfrases sozinha.
      </p>
    </Callout>
  ) : null;
  return { evaluate, selfCheck };
}

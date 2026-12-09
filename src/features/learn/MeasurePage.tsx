import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { isPassing } from '@/engine/evaluate';
import { isMeasureDone, nextItem, submitAnswer } from '@/engine/measure';
import type { Evaluation } from '@/engine/types';
import { useLearner } from '@/store/learner';
import { btnGhost, Card, Feedback, NeedGoal, NextButton, plural } from './parts';
import { AnsweredChoice, AnsweredFree, Question, type Submission } from './Question';
import { useEvaluate } from './useEval';

export function MeasurePage() {
  const curriculum = useCurriculum();
  const nav = useNavigate();
  const { goal, measure, plan, answerMeasure, finishMeasure, claim } = useLearner();
  const { evaluate, selfCheck } = useEvaluate();
  const [busy, setBusy] = useState(false);
  // resposta corrigida à espera do aluno: só vira medida quando ele segue para a próxima
  const [review, setReview] = useState<{ itemId: string; s: Submission; ev: Evaluation }>();

  // fecha o diagnóstico quando não há mais itens (efeito, nunca durante o render)
  const exhausted = measure !== undefined && nextItem(curriculum, measure) === null;
  useEffect(() => {
    if (exhausted) finishMeasure();
  }, [exhausted, finishMeasure]);

  if (!goal) return <NeedGoal />;
  if (!measure) return plan ? <Navigate to="/aprender/plano" replace /> : <NeedGoal />;

  const next = nextItem(curriculum, measure);
  if (!next) return null;
  const goalTitle = curriculum.byId.get(goal)!.title;
  const answered = measure.assessed.length;

  const shown = review?.itemId === next.item.id ? review : undefined;
  const outcome = (r: { s: Submission; ev: Evaluation }) => ({
    correct: isPassing(r.ev),
    confidence: r.s.confidence,
    misconception: r.s.misconception,
  });
  const last = shown
    ? isMeasureDone(curriculum, submitAnswer(curriculum, measure, outcome(shown)))
    : false;

  const submit = async (s: Submission) => {
    setBusy(true);
    const ev = await evaluate(next.item, s);
    setBusy(false);
    setReview({ itemId: next.item.id, s, ev });
  };

  /** Grava a resposta corrigida e segue. */
  const commit = () => {
    if (!shown) return;
    const o = outcome(shown);
    if (shown.s.justification && o.correct)
      claim({
        conceptId: next.conceptId,
        label: shown.s.justification,
        reasoning: 'Justificativa dada no diagnóstico.',
      });
    setReview(undefined);
    answerMeasure(o);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Medir: o que você já sabe</h1>
        <p className="text-fg-muted">
          Objetivo: <strong>{goalTitle}</strong>. Responda sem consultar nada, isto não vale nota.
          Se for chute, marque uma chance baixa de acerto: assim o plano sai mais preciso.
        </p>
        <p className="mt-1 text-sm text-fg-muted" aria-live="polite">
          Medindo agora: {curriculum.byId.get(next.conceptId)!.title} ·{' '}
          {plural(answered, 'conceito avaliado', 'conceitos avaliados')}
        </p>
      </div>
      <Card>
        {shown ? (
          <div className="space-y-4">
            {next.item.kind === 'choice' ? (
              <AnsweredChoice item={next.item} chosenText={shown.s.answer} />
            ) : (
              <AnsweredFree
                prompt={next.item.prompt}
                answer={shown.s.answer}
                ok={isPassing(shown.ev)}
              >
                <Feedback e={shown.ev} showCriteria />
              </AnsweredFree>
            )}
            <NextButton onClick={commit}>{last ? 'Ver meu plano' : 'Próxima pergunta'}</NextButton>
          </div>
        ) : (
          <Question
            key={next.item.id}
            item={next.item}
            withConfidence
            onSubmit={submit}
            busy={busy}
            submitLabel="Responder"
          />
        )}
        {selfCheck}
      </Card>
      {!last && (
        <button
          className={btnGhost}
          onClick={() => {
            commit();
            finishMeasure();
            nav('/aprender/plano');
          }}
        >
          Encerrar diagnóstico e ver o plano
        </button>
      )}
    </div>
  );
}

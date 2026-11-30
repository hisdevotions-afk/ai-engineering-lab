import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { curriculum } from '@/content';
import { isPassing } from '@/engine/evaluate';
import { nextItem } from '@/engine/measure';
import { useLearner } from '@/store/learner';
import { btnGhost, Card, NeedGoal } from './parts';
import { Question, type Submission } from './Question';
import { useEvaluate } from './useEval';

export function MeasurePage() {
  const nav = useNavigate();
  const { goal, measure, plan, answerMeasure, finishMeasure, claim } = useLearner();
  const evaluate = useEvaluate();
  const [busy, setBusy] = useState(false);

  if (!goal) return <NeedGoal />;
  if (!measure) return plan ? <Navigate to="/aprender/plano" replace /> : <NeedGoal />;

  const next = nextItem(curriculum, measure);
  if (!next) {
    finishMeasure();
    return <Navigate to="/aprender/plano" replace />;
  }
  const goalTitle = curriculum.byId.get(goal)!.title;
  const answered = measure.assessed.length;

  const submit = async (s: Submission) => {
    setBusy(true);
    const ev = await evaluate(next.item, s);
    const correct = isPassing(ev);
    if (s.justification && correct)
      claim({
        conceptId: next.conceptId,
        label: s.justification,
        reasoning: 'Justificativa dada no diagnóstico.',
      });
    answerMeasure({ correct, confidence: s.confidence });
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Medir: o que você já sabe</h1>
        <p className="text-slate-700">
          Objetivo: <strong>{goalTitle}</strong>. Responda sem consultar nada; não vale nota. Dizer
          “chutei” ajuda o plano a ficar certo.
        </p>
        <p className="text-sm text-slate-600" aria-live="polite">
          {answered} conceito(s) avaliado(s)
        </p>
      </div>
      <Card>
        <p className="mb-3 text-sm font-medium text-indigo-800">
          Tema: {curriculum.byId.get(next.conceptId)!.title}
        </p>
        <Question
          key={next.item.id}
          item={next.item}
          withConfidence
          onSubmit={submit}
          busy={busy}
          submitLabel="Responder e continuar"
        />
      </Card>
      <button
        className={btnGhost}
        onClick={() => {
          finishMeasure();
          nav('/aprender/plano');
        }}
      >
        Encerrar diagnóstico e ver o plano
      </button>
    </div>
  );
}

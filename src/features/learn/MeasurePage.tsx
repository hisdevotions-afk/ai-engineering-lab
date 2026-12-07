import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { isPassing } from '@/engine/evaluate';
import { nextItem } from '@/engine/measure';
import { useLearner } from '@/store/learner';
import { btnGhost, Card, NeedGoal, plural } from './parts';
import { Question, type Submission } from './Question';
import { useEvaluate } from './useEval';

export function MeasurePage() {
  const curriculum = useCurriculum();
  const nav = useNavigate();
  const { goal, measure, plan, answerMeasure, finishMeasure, claim } = useLearner();
  const evaluate = useEvaluate();
  const [busy, setBusy] = useState(false);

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
    answerMeasure({ correct, confidence: s.confidence, misconception: s.misconception });
    setBusy(false);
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

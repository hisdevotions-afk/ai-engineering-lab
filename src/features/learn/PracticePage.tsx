import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { isPassing } from '@/engine/evaluate';
import { isDue } from '@/engine/practice';
import { cid } from '@/engine/types';
import { useLearner } from '@/store/learner';
import { LabHost } from './LabHost';
import { btn, btnGhost, Callout, Card, Feedback, plural } from './parts';
import { AnsweredChoice, Question, type Submission } from './Question';
import { useEvaluate } from './useEval';

export function PracticePage() {
  const curriculum = useCurriculum();
  const [params] = useSearchParams();
  const wanted = params.get('conceito') ? cid(params.get('conceito')!) : undefined;
  // conceito desconhecido na URL é ignorado (vira prática geral)
  const focus = wanted && curriculum.byId.has(wanted) ? wanted : undefined;
  const {
    practiceSet,
    practiceIndex,
    practiceResult,
    drawPractice,
    savePracticeResult,
    answerPractice,
    mastery,
  } = useLearner();
  const evaluate = useEvaluate();
  const [busy, setBusy] = useState(false);

  const [now] = useState(() => Date.now());
  const studied = Object.values(mastery).filter((m) => m.attempts > 0);
  const due = studied.filter((m) => (!focus || m.conceptId === focus) && isDue(m, now)).length;

  if (studied.length === 0)
    return (
      <Card>
        <h1 className="text-xl font-semibold tracking-tight">Nada para praticar ainda</h1>
        <p className="mt-2">A prática usa o que você já estudou. Complete uma lição primeiro.</p>
        <Link to="/aprender/plano" className={`${btn} mt-3`}>
          Ir para o plano
        </Link>
      </Card>
    );

  const focusConcept = focus ? curriculum.byId.get(focus) : undefined;
  if (
    focusConcept &&
    !studied.some((m) => m.conceptId === focusConcept.id) &&
    practiceSet.length === 0
  )
    return (
      <Card className="space-y-3">
        <h1 className="text-xl font-semibold tracking-tight">
          Você ainda não estudou “{focusConcept.title}”
        </h1>
        <p>
          A prática usa o que você já estudou. Faça a lição primeiro e depois volte para praticar.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to={`/aprender/licao/${focusConcept.id}`} className={btn}>
            Estudar a lição
          </Link>
          <Link to="/aprender/praticar" className={btnGhost}>
            Praticar o que já estudei
          </Link>
        </div>
      </Card>
    );

  const ref = practiceSet[practiceIndex];
  const wasFocus =
    practiceSet.length > 0 && (!focus || practiceSet.every((r) => r.conceptId === focus));

  if (!ref || !wasFocus) {
    const finished = practiceSet.length > 0 && practiceIndex >= practiceSet.length && wasFocus;
    return (
      <Card className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">Praticar</h1>
        {finished && (
          <Callout tone="ok" title="Rodada concluída">
            As revisões foram agendadas para 1, 3, 7 e 14 dias, conforme você acerta.
          </Callout>
        )}
        <p>
          Misturo conceitos de propósito e não digo qual deles cada problema usa: reconhecer o
          conceito certo faz parte do aprendizado.
          {due > 0 &&
            ` Você tem ${plural(due, 'conceito com revisão vencida', 'conceitos com revisão vencida')}.`}
        </p>
        <div className="flex flex-wrap gap-3">
          {due > 0 && (
            <button className={btn} onClick={() => drawPractice({ focus, onlyDue: true })}>
              Fazer revisões vencidas
            </button>
          )}
          <button className={due > 0 ? btnGhost : btn} onClick={() => drawPractice({ focus })}>
            {finished ? 'Nova rodada' : 'Começar prática'}
          </button>
          <Link className={btnGhost} to="/meu-grafo">
            Meu grafo
          </Link>
        </div>
      </Card>
    );
  }

  const concept = curriculum.byId.get(ref.conceptId)!;
  const practice = concept.practice.find((p) => p.id === ref.practiceId)!;
  const result = practiceResult;
  const answered = result?.kind === 'question' ? result : undefined;

  const submit = async (s: Submission) => {
    if (practice.item.kind === 'lab') return;
    setBusy(true);
    const evaluation = await evaluate(practice.item, s);
    savePracticeResult({
      kind: 'question',
      ref,
      index: practiceIndex,
      answer: s.answer,
      confidence: s.confidence,
      evaluation,
    });
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-muted">
        Problema {practiceIndex + 1} de {practiceSet.length}
      </p>
      <h1 className="text-2xl font-semibold tracking-tight">Praticar</h1>
      <Card className="space-y-4">
        <p className="text-sm font-medium text-accent-text">Contexto: {practice.context}</p>
        {practice.item.kind === 'lab' ? (
          <LabHost
            practice
            key={practice.id}
            task={practice.item.task}
            completed={result?.kind === 'lab'}
            onOk={() => savePracticeResult({ kind: 'lab', ref, index: practiceIndex })}
          />
        ) : answered && practice.item.kind === 'choice' ? (
          <AnsweredChoice item={practice.item} chosenText={answered.answer} kind="Problema">
            <Feedback e={answered.evaluation} />
            {practice.item.explanation && !isPassing(answered.evaluation) && (
              <Callout title="Por quê">{practice.item.explanation}</Callout>
            )}
          </AnsweredChoice>
        ) : answered ? (
          <>
            <p className="text-lg font-medium">{practice.item.prompt}</p>
            <p>
              Sua resposta: <strong>{answered.answer}</strong>
            </p>
            <Feedback e={answered.evaluation} showCriteria />
          </>
        ) : (
          <Question
            key={practice.id}
            item={practice.item}
            withConfidence
            onSubmit={submit}
            busy={busy}
            submitLabel="Responder"
            kind="Problema"
          />
        )}
        {result && (
          <>
            <p className="text-sm text-fg-muted">
              Este problema usava: <strong>{concept.title}</strong>.
            </p>
            <button className={btn} onClick={answerPractice}>
              {practiceIndex + 1 >= practiceSet.length ? 'Concluir rodada' : 'Próximo problema'}
            </button>
          </>
        )}
      </Card>
    </div>
  );
}

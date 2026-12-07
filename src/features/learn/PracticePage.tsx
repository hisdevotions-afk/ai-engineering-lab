import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { isPassing } from '@/engine/evaluate';
import { hintLadder, isDue } from '@/engine/practice';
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
  const [hints, setHints] = useState({ index: -1, used: 0 });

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
            O que você errou, ou só acertou com dica, voltou no fim em outro problema. As revisões
            foram agendadas para 1, 3, 7 e 14 dias, conforme você acerta sem dica.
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
  const ladder = hintLadder(concept, practice);
  // depois de respondido vale o que foi salvo; antes, as dicas abertas nesta tela
  const hintsUsed = result
    ? (result.hintsUsed ?? 0)
    : hints.index === practiceIndex
      ? hints.used
      : 0;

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
      hintsUsed,
    });
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-muted">
        Problema {practiceIndex + 1} de {practiceSet.length}
        {ref.retest && ' · reteste: o mesmo conceito, em outro problema'}
      </p>
      <h1 className="text-2xl font-semibold tracking-tight">Praticar</h1>
      <Card className="space-y-4">
        <p className="text-sm font-medium text-accent-text">Contexto: {practice.context}</p>
        {practice.item.kind === 'lab' ? (
          <LabHost
            practice
            key={practice.id}
            task={practice.item.task}
            completed={result?.kind === 'lab' && !result.skipped}
            onOk={() => savePracticeResult({ kind: 'lab', ref, index: practiceIndex, hintsUsed })}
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
        {hintsUsed > 0 && (
          <Callout title={hintsUsed > 1 ? 'Dicas' : 'Dica'}>
            <ol className="list-decimal space-y-1 pl-5">
              {ladder.slice(0, hintsUsed).map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ol>
          </Callout>
        )}
        {!result && hintsUsed < ladder.length && (
          <button
            className={btnGhost}
            onClick={() => setHints({ index: practiceIndex, used: hintsUsed + 1 })}
          >
            {hintsUsed === 0 ? 'Pedir uma dica' : 'Mais uma dica'}
          </button>
        )}
        {practice.item.kind === 'lab' && !result && (
          <button
            className={btnGhost}
            onClick={() =>
              savePracticeResult({
                kind: 'lab',
                ref,
                index: practiceIndex,
                hintsUsed,
                skipped: true,
              })
            }
          >
            Pular este problema
          </button>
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

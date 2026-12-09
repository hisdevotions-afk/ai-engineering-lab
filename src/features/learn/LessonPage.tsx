import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { isPassing } from '@/engine/evaluate';
import { isMastered } from '@/engine/mastery';
import { RagScene } from './scenes/RagScene';
import { nextToLearn } from '@/engine/plan';
import {
  canContinue,
  canSkip,
  currentStep,
  explainText,
  isLessonDone,
  lessonFeedback,
  readingsBefore,
} from '@/engine/teach';
import { knownOf } from '@/store/learner';
import { cid } from '@/engine/types';
import { useLearner } from '@/store/learner';
import { FactCheck } from './FactCheck';
import { LabHost } from './LabHost';
import { btn, btnGhost, Callout, Card, Feedback, Md, NextButton, OriginNotice } from './parts';
import { AnsweredChoice, AnsweredFree, Question, WrongPick, type Submission } from './Question';
import { useEvaluate } from './useEval';

export function LessonPage() {
  const curriculum = useCurriculum();
  const { id = '' } = useParams();
  const concept = curriculum.byId.get(cid(id));
  const { lessons, beginLesson, lessonEvent, plan, mastery, completed } = useLearner();
  const { evaluate, selfCheck } = useEvaluate();
  const [busy, setBusy] = useState(false);
  const [predText, setPredText] = useState('');
  const [reading, setReading] = useState('');
  const state = lessons[id];

  useEffect(() => {
    if (concept) beginLesson(concept.id);
  }, [concept, beginLesson]);

  if (!concept)
    return (
      <Card>
        <h1 className="text-xl font-semibold tracking-tight">Lição não encontrada</h1>
        <Link className="underline" to="/aprender/plano">
          Voltar ao plano
        </Link>
      </Card>
    );
  if (!state) return null;

  if (isLessonDone(concept, state)) {
    // plano primeiro; acabou o plano, segue pelo currículo: o aprendizado não para no objetivo
    const next =
      plan?.steps.find(
        (s) => s !== concept.id && !completed.includes(s) && !isMastered(mastery[s]?.pKnown ?? 0),
      ) ?? nextToLearn(curriculum, knownOf(mastery), completed, concept.id);
    return (
      <Card className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">Lição concluída: {concept.title}</h1>
        <p>
          As ideias desta lição, e como uma leva à outra, foram para o seu grafo de conhecimento.
        </p>
        {(state.skipped ?? 0) > 0 && (
          <Callout title="Revisão marcada">
            Você pulou {state.skipped === 1 ? 'um passo' : `${state.skipped} passos`}. Esse conceito
            volta na prática de amanhã.
          </Callout>
        )}
        {!next && (
          <p className="text-fg-muted">
            Você terminou o curso. Para seguir, pergunte sobre outro tema na tela inicial ou
            continue praticando.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {next && (
            <Link to={`/aprender/licao/${next}`} className={btn}>
              Próxima lição: {curriculum.byId.get(next)!.title}
            </Link>
          )}
          <Link to={`/aprender/praticar?conceito=${concept.id}`} className={next ? btnGhost : btn}>
            Praticar este conceito
          </Link>
          <Link to="/meu-grafo" className={btnGhost}>
            Ver meu grafo
          </Link>
          <Link to="/aprender/plano" className={btnGhost}>
            Plano
          </Link>
        </div>
      </Card>
    );
  }

  const step = currentStep(concept, state)!;
  const attempt = lessonFeedback(concept, state);
  const feedback = attempt?.evaluation;
  const attemptedStep = attempt && concept.lesson[attempt.index];
  const showCriteria = attemptedStep?.kind === 'check' && attemptedStep.item.kind === 'free';
  const foundation = plan?.steps.find(
    (candidate) =>
      concept.prerequisites.includes(candidate) && !isMastered(mastery[candidate]?.pKnown ?? 0),
  );
  const support =
    attempt &&
    !state.passed &&
    foundation &&
    state.checks.filter((check) => check.index === attempt.index && !isPassing(check.evaluation))
      .length >= 2
      ? curriculum.byId.get(foundation)
      : undefined;
  const supportStudied = support && completed.includes(support.id);
  const go = () => {
    setPredText('');
    setReading('');
    lessonEvent(concept.id, { type: 'continue', reading });
  };

  const onCheck = async (s: Submission) => {
    if (step.kind !== 'check') return;
    setBusy(true);
    const ev = await evaluate(step.item, s, readingsBefore(concept, state, state.index));
    const passed = isPassing(ev);
    lessonEvent(concept.id, { type: 'check', answer: s.answer, evaluation: ev, passed });
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-fg-muted">
          Lição · passo {state.index + 1} de {concept.lesson.length}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">{concept.title}</h1>
      </div>
      <OriginNotice concept={concept} />
      <Card className="space-y-4">
        {step.kind === 'predict' && (
          <>
            <p className="text-sm font-medium text-accent-text">
              Antes de explicar: faça uma previsão
            </p>
            <p className="text-lg font-medium">{step.prompt}</p>
            {!state.revealed ? (
              step.options ? (
                <ul className="space-y-2">
                  {step.options.map((o) => (
                    <li key={o.id}>
                      <button
                        className={`${btnGhost} w-full justify-start text-left`}
                        onClick={() => lessonEvent(concept.id, { type: 'predict', answer: o.text })}
                      >
                        {o.text}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (predText.trim())
                      lessonEvent(concept.id, { type: 'predict', answer: predText.trim() });
                  }}
                  className="space-y-2"
                >
                  <label htmlFor="pred" className="sr-only">
                    Sua previsão
                  </label>
                  <textarea
                    id="pred"
                    rows={3}
                    value={predText}
                    onChange={(e) => setPredText(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface p-2 text-fg"
                  />
                  <button className={btn} disabled={!predText.trim()}>
                    Registrar previsão
                  </button>
                </form>
              )
            ) : (
              <>
                <p>
                  Sua previsão: <strong>{state.predictions.at(-1)?.answer}</strong>
                </p>
                <Callout tone="info" title="O que acontece de verdade">
                  <p>{step.reveal}</p>
                </Callout>
              </>
            )}
          </>
        )}
        {step.kind === 'explain' && (
          <>
            {feedback && <Feedback e={feedback} showCriteria={showCriteria} />}
            {feedback &&
              !isPassing(feedback) &&
              attemptedStep?.kind === 'check' &&
              attemptedStep.item.kind === 'choice' && (
                <WrongPick item={attemptedStep.item} chosenText={attempt?.answer} />
              )}
            {feedback && !isPassing(feedback) && (
              <Callout title="Outro ângulo">
                Aqui vai a mesma ideia explicada de outro jeito. Depois você tenta a verificação de
                novo.
              </Callout>
            )}
            {step.visual?.kind === 'scene' && <RagScene />}
            <Md text={explainText(step, state)} />
            {concept.origin && (
              <FactCheck
                key={`${concept.id}-${state.index}-${state.failures}`}
                topic={concept.origin.topic}
                text={explainText(step, state)}
              />
            )}
            <ReadingField
              key={`${concept.id}-${state.index}-${state.failures}`}
              value={reading}
              onChange={setReading}
              before={state.readings?.filter((r) => r.index === state.index).at(-1)?.text}
            />
          </>
        )}
        {step.kind === 'check' && (
          <>
            {state.passed && feedback ? (
              step.item.kind === 'choice' ? (
                <AnsweredChoice item={step.item} chosenText={attempt?.answer} kind="Verificação" />
              ) : (
                <AnsweredFree
                  prompt={step.item.prompt}
                  answer={attempt?.answer ?? ''}
                  ok
                  kind="Verificação"
                >
                  <Feedback e={feedback} showCriteria={showCriteria} />
                </AnsweredFree>
              )
            ) : (
              <>
                {feedback && <Feedback e={feedback} showCriteria={showCriteria} />}
                <Question
                  key={`${step.item.id}-${state.failures}`}
                  item={step.item}
                  withConfidence={false}
                  onSubmit={onCheck}
                  busy={busy}
                  submitLabel="Verificar"
                  kind="Verificação"
                />
                {selfCheck}
              </>
            )}
          </>
        )}
        {step.kind === 'lab' && (
          <LabHost
            key={`${concept.id}-${state.index}`}
            task={step.task}
            onOk={() => lessonEvent(concept.id, { type: 'lab', ok: true })}
          />
        )}
        {support && (
          <Callout title="Revise o pré-requisito">
            <Link
              className="underline"
              to={
                supportStudied
                  ? `/aprender/praticar?conceito=${support.id}`
                  : `/aprender/licao/${support.id}`
              }
            >
              {supportStudied ? 'Praticar' : 'Rever'} {support.title}
            </Link>
            <p>A lição fica salva neste passo para você retomar depois.</p>
          </Callout>
        )}
        {(canContinue(concept, state) || canSkip(concept, state)) && (
          <div className="flex flex-wrap gap-3">
            {canContinue(concept, state) &&
              (step.kind === 'check' && state.passed ? (
                <NextButton key={state.index} onClick={go}>
                  Continuar
                </NextButton>
              ) : (
                <button className={btn} onClick={go}>
                  Continuar
                </button>
              ))}
            {canSkip(concept, state) && (
              <button
                className={btnGhost}
                onClick={() => lessonEvent(concept.id, { type: 'skip' })}
              >
                {step.kind === 'lab' ? 'Pular o laboratório' : 'Seguir sem acertar'}
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

/**
 * Pensar em voz alta enquanto lê: o que fez sentido, onde estranhou, o que lembrou. Opcional e sem
 * nota; ajuda a corrigir a leitura quando a verificação falha.
 */
function ReadingField({
  value,
  onChange,
  before,
}: {
  value: string;
  onChange: (v: string) => void;
  before?: string;
}) {
  return (
    <div className="space-y-2 border-t border-border pt-3">
      {before && (
        <p className="text-sm text-fg-muted">
          Na leitura anterior você escreveu: <em>“{before}”</em>. Onde isso desvia do texto?
        </p>
      )}
      <label htmlFor="reading" className="block text-sm font-medium">
        O que passou pela sua cabeça lendo isto?{' '}
        <span className="font-normal text-fg-muted">(opcional)</span>
      </label>
      <textarea
        id="reading"
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="O que fez sentido, onde estranhou, o que isso te lembrou…"
        className="w-full rounded-md border border-border bg-surface p-2 text-sm text-fg placeholder:text-fg-muted"
      />
    </div>
  );
}

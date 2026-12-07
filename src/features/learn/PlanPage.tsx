import { Link, useNavigate } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { isMastered } from '@/engine/mastery';
import { nextToLearn } from '@/engine/plan';
import { knownOf, useLearner } from '@/store/learner';
import { btn, btnGhost, Callout, Card, NeedGoal } from './parts';

export function PlanPage() {
  const curriculum = useCurriculum();
  const nav = useNavigate();
  const { plan, goal, mastery, completed, accept, notice, dismissNotice, measure } = useLearner();
  if (!goal) return <NeedGoal />;
  if (!plan)
    return (
      <Card>
        <h1 className="text-xl font-semibold tracking-tight">Ainda sem plano</h1>
        <p className="mt-2">Faça o diagnóstico para eu montar sua trilha.</p>
        <Link to="/aprender/medir" className={`${btn} mt-3`}>
          {measure ? 'Continuar o diagnóstico' : 'Começar o diagnóstico'}
        </Link>
      </Card>
    );
  const isDone = (id: string) => completed.includes(id) || isMastered(mastery[id]?.pKnown ?? 0);
  const remaining = plan.steps.filter((id) => !isDone(id));
  const first = remaining[0];
  const accepted = plan.acceptedAt !== undefined;
  const goalTitle = curriculum.byId.get(plan.goal)!.title;
  const beyond = first ? undefined : nextToLearn(curriculum, knownOf(mastery), completed);
  const beyondLinks = (
    <div className="mt-3 flex flex-wrap gap-3">
      {beyond && (
        <Link to={`/aprender/licao/${beyond}`} className={btn}>
          Continuar aprendendo: {curriculum.byId.get(beyond)!.title}
        </Link>
      )}
      <Link to="/aprender/praticar" className={beyond ? btnGhost : btn}>
        Praticar
      </Link>
      <Link to="/" className={btnGhost}>
        Escolher outro tema
      </Link>
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Seu plano para “{goalTitle}”</h1>
      {notice && (
        <Callout tone="warn" title="Plano atualizado">
          <p>{notice}</p>
          <button className="mt-2 underline" onClick={dismissNotice}>
            Entendi
          </button>
        </Callout>
      )}
      {plan.steps.length === 0 ? (
        <Card>
          <p>Você já domina tudo o que esse objetivo exige. Bora para o próximo passo?</p>
          {beyondLinks}
        </Card>
      ) : (
        <>
          <p className="text-fg-muted">
            Só entram aqui os conceitos que ainda não estão firmes, na ordem em que um depende do
            outro.
          </p>
          <ol className="space-y-3">
            {plan.steps.map((id, i) => {
              const c = curriculum.byId.get(id)!;
              const done = isDone(id);
              return (
                <li key={id}>
                  <Card className={done ? 'opacity-70' : ''}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-semibold">
                        {i + 1}. {c.title}
                        {done && ' ✓'}
                        {c.origin && (
                          <span className="ml-2 rounded-full border border-border px-2 py-0.5 align-middle text-xs font-normal text-fg-muted">
                            Gerado por IA · não revisado
                          </span>
                        )}
                      </h2>
                      {!done && accepted && (
                        <Link className="underline" to={`/aprender/licao/${id}`}>
                          Abrir lição
                        </Link>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-fg-muted">{plan.rationale[id]}</p>
                  </Card>
                </li>
              );
            })}
          </ol>
          {plan.assumed && plan.assumed.length > 0 && (
            <p className="text-sm text-fg-muted">
              Dei como sabido, sem perguntar, porque você acertou o que depende disso:{' '}
              {plan.assumed.map((id) => curriculum.byId.get(id)?.title ?? id).join(', ')}. Se algo
              travar na lição, eu volto nele.
            </p>
          )}
          {!accepted ? (
            <div className="flex flex-wrap gap-3">
              <button
                className={btn}
                onClick={() => {
                  accept();
                  if (first) nav(`/aprender/licao/${first}`);
                }}
              >
                Aceitar plano e começar
              </button>
              <Link to="/" className={btnGhost}>
                Trocar de objetivo
              </Link>
            </div>
          ) : first ? (
            <Link to={`/aprender/licao/${first}`} className={btn}>
              Continuar: {curriculum.byId.get(first)!.title}
            </Link>
          ) : (
            <Card>
              <p>Plano concluído. O aprendizado não para aqui:</p>
              {beyondLinks}
            </Card>
          )}
        </>
      )}
    </div>
  );
}

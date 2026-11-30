import { Link, useNavigate } from 'react-router-dom';
import { CONCEPTS, curriculum } from '@/content';
import { isMastered } from '@/engine/mastery';
import { useLearner } from '@/store/learner';
import { btn, btnGhost, Card } from './parts';

export function HomePage() {
  const nav = useNavigate();
  const { goal, plan, mastery, chooseGoal, completed } = useLearner();
  const goalTitle = goal ? curriculum.byId.get(goal)?.title : undefined;
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">AI Engineering Lab</h1>
        <p className="max-w-2xl text-lg text-slate-700">
          Aprenda AI Engineering na prática. Um tutor mede o que você já sabe, monta uma trilha só
          com as lacunas, ensina pedindo previsões e avalia o seu raciocínio. Tudo roda no seu
          navegador, sem conta e sem chave.
        </p>
      </header>

      {goal && (
        <Card>
          <h2 className="text-xl font-semibold">Continuar de onde parou</h2>
          <p className="mt-1">
            Objetivo atual: <strong>{goalTitle}</strong> · {completed.length} lição(ões)
            concluída(s).
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link to={plan ? '/aprender/plano' : '/aprender/medir'} className={btn}>
              {plan ? 'Ver meu plano' : 'Continuar o diagnóstico'}
            </Link>
            <Link to="/aprender/praticar" className={btnGhost}>
              Praticar
            </Link>
            <Link to="/meu-grafo" className={btnGhost}>
              Meu grafo
            </Link>
          </div>
        </Card>
      )}

      <section aria-labelledby="objetivo">
        <h2 id="objetivo" className="text-xl font-semibold">
          Qual é o seu objetivo?
        </h2>
        <p className="text-slate-700">
          Escolha o que quer dominar. Vou medir os pré-requisitos antes de ensinar.
        </p>
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {CONCEPTS.map((c) => (
            <li key={c.id}>
              <Card className="h-full">
                <h3 className="font-semibold">{c.title}</h3>
                <p className="mt-1 text-sm text-slate-700">{c.summary}</p>
                {c.prerequisites.length > 0 && (
                  <p className="mt-1 text-xs text-slate-600">
                    Antes: {c.prerequisites.map((p) => curriculum.byId.get(p)!.title).join(', ')}
                  </p>
                )}
                <button
                  className={`${btn} mt-3`}
                  onClick={() => {
                    chooseGoal(c.id);
                    nav('/aprender/medir');
                  }}
                >
                  Quero aprender: {c.title}
                  {isMastered(mastery[c.id]?.pKnown ?? 0) ? ' (revisar)' : ''}
                </button>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-slate-600">
        Prefere explorar sozinho? Abra os{' '}
        <Link to="/labs" className="underline">
          laboratórios
        </Link>
        .
      </p>
    </div>
  );
}

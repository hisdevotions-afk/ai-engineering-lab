import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CONCEPTS, curriculum } from '@/content';
import { isMastered } from '@/engine/mastery';
import type { ConceptId } from '@/engine/types';
import { bm25Search, buildBm25 } from '@/labs/core/bm25';
import { tokenize } from '@/labs/core/text';
import { PRESETS } from '@/llm/adapter';
import { useLearner } from '@/store/learner';
import { useSettings } from '@/store/settings';
import { ConceptMap } from './ConceptMap';

// ponytail: radical = 5 primeiras letras ("agentes"→"agent", "avaliar"/"avaliação"→"avali");
// troque por um stemmer de verdade ou embeddings se o currículo crescer
const stem = (text: string) =>
  tokenize(text)
    .map((w) => w.slice(0, 5))
    .join(' ');
const index = buildBm25(
  CONCEPTS.map((c) => ({ id: c.id, text: stem(`${c.title} ${c.title} ${c.summary}`) })),
);

/** Conceitos que casam com o pedido (BM25 sobre título + resumo), do mais ao menos provável. */
export function matchConcepts(text: string): { id: ConceptId; score: number }[] {
  return bm25Search(index, stem(text), 3)
    .filter((r) => r.score > 0)
    .map((r) => ({ id: r.id as ConceptId, score: r.score }));
}

type Mode = 'ensinar' | 'praticar';

export function HomePage() {
  const nav = useNavigate();
  const { goal, plan, mastery, chooseGoal } = useLearner();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Mode>('ensinar');
  const [options, setOptions] = useState<ConceptId[]>();
  const [notFound, setNotFound] = useState(false);
  const llmLabel = useLlmLabel();
  const goalTitle = goal ? curriculum.byId.get(goal)?.title : undefined;
  const mastered = useMemo(
    () => new Set(CONCEPTS.filter((c) => isMastered(mastery[c.id]?.pKnown ?? 0)).map((c) => c.id)),
    [mastery],
  );

  const start = (id: ConceptId) => {
    // praticar não troca o objetivo: chooseGoal recomeça o diagnóstico e descarta o plano
    if (mode === 'praticar') return nav(`/aprender/praticar?conceito=${id}`);
    chooseGoal(id);
    nav('/aprender/medir');
  };

  const submit = () => {
    const q = text.trim();
    if (!q) return;
    const hits = matchConcepts(q);
    setNotFound(hits.length === 0);
    // um vencedor claro vai direto; empate pede para o aluno escolher
    if (hits.length === 1 || (hits.length > 1 && hits[0]!.score >= hits[1]!.score * 1.5))
      start(hits[0]!.id);
    else setOptions(hits.length ? hits.map((h) => h.id) : undefined);
  };

  return (
    <div className="relative flex min-h-[calc(100vh-6.5rem)] flex-col">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--color-viz-2)_14%,transparent)_0%,transparent_60%)]"
      />
      <h1 className="sr-only">AI Engineering Lab</h1>

      <section className="relative flex flex-1 items-center justify-center pt-6">
        <ConceptMap mastered={mastered} goal={goal} onPick={start} />
      </section>

      <div className="relative mx-auto max-w-md pb-4 text-center font-mono text-balance text-sm leading-relaxed text-fg-muted">
        {goalTitle ? (
          <p>
            Objetivo atual:
            <br />
            <span className="text-fg">{goalTitle}</span>
          </p>
        ) : (
          <p>
            Cada ponto é um conceito.
            <br />
            Escolha um objetivo e eu meço o que você já sabe.
          </p>
        )}
      </div>

      <section aria-label="Começar" className="relative mx-auto w-full max-w-2xl space-y-3 pb-4">
        {goalTitle && (
          <p className="text-center text-sm">
            <Link
              to={plan ? '/aprender/plano' : '/aprender/medir'}
              className="text-accent underline-offset-4 hover:underline"
            >
              Continuar {goalTitle} →
            </Link>
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex items-end gap-2 rounded-lg border border-border bg-surface p-2 shadow-card focus-within:border-accent"
        >
          <label htmlFor="pedido" className="sr-only">
            O que você quer aprender?
          </label>
          <textarea
            id="pedido"
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOptions(undefined);
              setNotFound(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="O que você quer aprender?"
            className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-fg outline-none placeholder:text-fg-muted"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="grid size-10 shrink-0 place-items-center rounded-md bg-surface-2 text-fg hover:bg-accent hover:text-accent-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40 disabled:hover:bg-surface-2 disabled:hover:text-fg"
          >
            <span aria-hidden>↵</span>
            <span className="sr-only">Começar</span>
          </button>
        </form>

        <div aria-live="polite" className="text-center text-sm">
          {options && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-fg-muted">Você quis dizer:</span>
              {options.map((id) => (
                <button key={id} className={chip} onClick={() => start(id)}>
                  {curriculum.byId.get(id)!.title}
                </button>
              ))}
            </div>
          )}
          {notFound && (
            <p className="text-fg-muted">
              Esse tema ainda não está no currículo. Escolha um dos temas abaixo.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <div
            role="radiogroup"
            aria-label="Modo"
            className="flex rounded-md border border-border p-0.5"
          >
            {(['ensinar', 'praticar'] as const).map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                className={`rounded px-3 py-1 font-mono text-xs tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-accent ${
                  mode === m ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:text-fg'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <Link
            to="/labs"
            className="font-mono text-xs tracking-wider text-fg-muted uppercase hover:text-accent"
          >
            Labs
          </Link>
          <Link
            to="/config"
            className="font-mono text-xs tracking-wider text-fg-muted uppercase hover:text-accent"
          >
            Modelo: {llmLabel}
          </Link>
        </div>

        <ul aria-label="Sugestões" className="flex flex-wrap justify-center gap-2 pt-1">
          {CONCEPTS.map((c) => (
            <li key={c.id}>
              <button
                className={`${chip} ${goal === c.id ? 'border-accent text-accent' : ''}`}
                title={c.summary}
                onClick={() => start(c.id)}
              >
                <span className="sr-only">Quero aprender: </span>
                {c.title}
                {mastered.has(c.id) && <span className="ml-1 text-ok">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const chip =
  'rounded-full border border-border bg-surface px-3 py-1 text-sm text-fg-muted hover:border-accent hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

function useLlmLabel() {
  const llm = useSettings((s) => s.llm);
  return llm.provider === 'none' ? 'rubrica' : llm.model || PRESETS[llm.provider].label;
}

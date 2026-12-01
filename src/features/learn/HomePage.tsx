import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, BookOpen, Check, ChevronDown, Dumbbell, type LucideIcon } from 'lucide-react';
import { CONCEPTS, curriculum } from '@/content';
import { isMastered } from '@/engine/mastery';
import type { ConceptId } from '@/engine/types';
import { bm25Search, buildBm25 } from '@/labs/core/bm25';
import { tokenize } from '@/labs/core/text';
import { PRESETS } from '@/llm/adapter';
import { useLearner } from '@/store/learner';
import { useSettings } from '@/store/settings';
import maoHumano from './home/mao-humano.webp';
import maoMaquina from './home/mao-maquina.webp';
import { VoxelSpark } from './home/VoxelSpark';
import './home/home.css';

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
  const { goal, mastery, chooseGoal } = useLearner();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Mode>('ensinar');
  const [options, setOptions] = useState<ConceptId[]>();
  const [notFound, setNotFound] = useState(false);
  const llmLabel = useLlmLabel();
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
    <div className="home-stage relative flex min-h-[calc(100dvh-3.5rem)] flex-col overflow-x-clip md:min-h-dvh">
      <h1 className="sr-only">AI Engineering Lab</h1>

      <div className="relative z-10 mx-auto w-full max-w-4xl px-5 pt-12 text-center md:pt-20">
        <h2 className="text-[clamp(1.9rem,3.4vw,3rem)] leading-[1.1] font-light tracking-[-0.035em] text-balance">
          <span>Do que você já entende</span> <span className="text-(--dim)">ao que você quer</span>{' '}
          <span className="text-(--dim)">entender,</span> <span>um passo de cada vez</span>
        </h2>
        <p className="mx-auto mt-4 max-w-[62ch] font-mono text-[13px] leading-relaxed text-(--dim)">
          um tutor mede o seu ponto de partida, monta o caminho até o objetivo e ensina um
          raciocínio por vez
        </p>
      </div>

      <div className="hands" aria-hidden>
        <img src={maoMaquina} alt="" className="hand hand-left" width={990} height={360} />
        <VoxelSpark />
        <img src={maoHumano} alt="" className="hand hand-right" width={642} height={318} />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[720px] px-4 pb-10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="rounded-xl border border-white/12 bg-white/[0.04] p-3 shadow-[0_12px_40px_rgb(0_0_0/0.5)] backdrop-blur-md transition-[border-color] duration-200 focus-within:border-white/25 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-[#a99cff]"
        >
          <label htmlFor="pedido" className="sr-only">
            O que você quer entender?
          </label>
          <textarea
            id="pedido"
            rows={2}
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
            placeholder="O que você quer entender? Ex.: como um RAG acha a resposta certa"
            className="block max-h-48 min-h-14 w-full resize-none bg-transparent px-2 py-1.5 text-[16px] text-(--ink) caret-[#a99cff] outline-none placeholder:text-(--dim) focus-visible:outline-none"
          />
          <div className="mt-2 flex items-center gap-2">
            <div
              role="radiogroup"
              aria-label="Modo"
              className="flex rounded-full bg-white/[0.06] p-0.5"
            >
              {MODES.map(([m, label, Icon]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors ${
                    mode === m
                      ? 'bg-white/[0.12] font-medium text-(--ink)'
                      : 'text-(--dim) hover:text-(--ink)'
                  }`}
                >
                  <Icon aria-hidden size={14} strokeWidth={1.75} />
                  {label}
                </button>
              ))}
            </div>
            <Link
              to="/config"
              className="ml-auto hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-(--dim) hover:bg-white/[0.06] hover:text-(--ink) sm:flex"
            >
              {llmLabel}
              <ChevronDown aria-hidden size={14} strokeWidth={1.75} />
              <span className="sr-only">(trocar modelo)</span>
            </Link>
            <button
              type="submit"
              disabled={!text.trim()}
              className="ml-auto grid size-9 shrink-0 place-items-center rounded-full bg-white text-black transition-opacity hover:bg-white/90 disabled:opacity-30 sm:ml-0"
            >
              <ArrowUp aria-hidden size={18} strokeWidth={1.75} />
              <span className="sr-only">Começar</span>
            </button>
          </div>
        </form>

        <div aria-live="polite" className="mt-3 min-h-6 text-center text-sm">
          {options && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-(--dim)">Você quis dizer:</span>
              {options.map((id) => (
                <button
                  key={id}
                  className={`${chip} border-white/30 text-(--ink)`}
                  onClick={() => start(id)}
                >
                  {curriculum.byId.get(id)!.title}
                </button>
              ))}
            </div>
          )}
          {notFound && (
            <p className="text-(--dim)">
              Esse tema ainda não está no currículo. Escolha um dos temas abaixo.
            </p>
          )}
        </div>

        <ul
          aria-label="Sugestões"
          className="-mx-4 mt-1 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:justify-center md:overflow-visible md:px-0"
        >
          {CONCEPTS.map((c) => (
            <li key={c.id}>
              <button
                className={`${chip} ${goal === c.id ? 'border-[#a99cff]/60 text-(--ink)' : ''}`}
                title={c.summary}
                onClick={() => start(c.id)}
              >
                <span className="sr-only">Quero aprender: </span>
                {c.title}
                {mastered.has(c.id) && (
                  <>
                    <Check aria-hidden size={14} strokeWidth={1.75} className="text-[#4ade80]" />
                    <span className="sr-only">(dominado)</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const MODES: [Mode, string, LucideIcon][] = [
  ['ensinar', 'Ensinar', BookOpen],
  ['praticar', 'Praticar', Dumbbell],
];

const chip =
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-white/[0.03] px-3 py-1.5 text-sm text-(--dim) transition-colors hover:border-white/25 hover:text-(--ink)';

function useLlmLabel() {
  const llm = useSettings((s) => s.llm);
  return llm.provider === 'none' ? 'Rubrica local' : llm.model || PRESETS[llm.provider].label;
}

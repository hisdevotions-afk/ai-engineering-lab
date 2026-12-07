import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, BookOpen, Check, Dumbbell, type LucideIcon } from 'lucide-react';
import { CONCEPTS } from '@/content';
import { useCurriculum } from '@/content/registry';
import { isMastered } from '@/engine/mastery';
import type { Concept, ConceptId } from '@/engine/types';
import { bm25Search, buildBm25 } from '@/labs/core/bm25';
import { tokenize } from '@/labs/core/text';
import { timeoutSignal } from '@/llm/adapter';
import { API_JUDGE_TIMEOUT_MS, CLI_JUDGE_TIMEOUT_MS } from '@/llm/engine';
import { useEngine } from '@/llm/useEngine';
import { useLearner } from '@/store/learner';
import { ConceptMap } from './ConceptMap';
import { ModelMenu } from './ModelMenu';
import { OpenPrompt } from './OpenPrompt';
import { routeQuestion } from './route';

// ponytail: radical = 5 primeiras letras ("agentes"→"agent", "avaliar"/"avaliação"→"avali");
// troque por um stemmer de verdade ou embeddings se o currículo crescer
const stem = (text: string) =>
  tokenize(text)
    .map((w) => w.slice(0, 5))
    .join(' ');
/**
 * Como as pessoas perguntam sobre cada conceito sem usar o título: sinônimos, termos em inglês
 * e sintomas. Conceitos gerados (modo aberto) ficam só com o próprio texto.
 */
const ALIASES: Record<string, string> = {
  'tokens-e-contexto':
    'token tokenizer tokenizacao bpe context window janela limite tamanho prompt longo custo por token truncar cortar',
  embeddings:
    'embedding vetor vector representacao semantica significado sentence transformer encoder modelo de embedding',
  'similaridade-vetorial':
    'cosine cosseno similarity distancia produto escalar dot product euclidiana parecido semelhante comparar textos',
  'busca-vetorial':
    'vector database banco vetorial vector store pinecone qdrant weaviate pgvector chroma faiss hnsw indice ann knn vizinhos proximos',
  chunking:
    'chunk chunks pedaco trecho dividir quebrar separar documento pdf overlap sobreposicao tamanho do pedaco',
  'rag-basico':
    'retrieval augmented generation recuperacao base de conhecimento documentos chatbot responder sobre meus dados alucinacao inventa grounding citar fontes',
  'rerank-e-busca-hibrida':
    'reranker rerank reranking cross encoder bm25 palavra chave lexical keyword busca hibrida hybrid search fusao rrf ordenar resultados',
  'avaliacao-de-rag':
    'avaliar rag metricas recall precision precisao faithfulness fidelidade ragas golden set resposta correta busca errada',
  'engenharia-de-contexto':
    'prompt engineering prompt caching cache system prompt instrucoes compactacao resumo historico memoria lost in the middle',
  'agentes-e-ferramentas':
    'agent agente agentes tool tools ferramenta function calling tool use react loop autonomo acao mcp model context protocol chamar api',
  'avaliacao-de-agentes':
    'eval evals evaluation llm as a judge juiz avaliar testar agente trajetoria benchmark regressao taxa de sucesso',
};

const lessonText = (c: Concept) =>
  c.lesson
    .map((s) =>
      s.kind === 'explain' ? s.markdown : s.kind === 'predict' ? `${s.prompt} ${s.reveal}` : '',
    )
    .join(' ');

const indexes = new WeakMap<
  readonly Concept[],
  { head: ReturnType<typeof buildBm25>; body: ReturnType<typeof buildBm25> }
>();
const indexOf = (concepts: readonly Concept[]) => {
  let i = indexes.get(concepts);
  if (!i) {
    const doc = (c: Concept, text: string) => ({ id: c.id, text: stem(text) });
    i = {
      head: buildBm25(
        concepts.map((c) => doc(c, `${c.title} ${c.title} ${ALIASES[c.id] ?? ''} ${c.summary}`)),
      ),
      body: buildBm25(
        concepts.map((c) =>
          doc(
            c,
            `${(c.propositions ?? []).map((p) => `${p.name} ${p.statement}`).join(' ')} ${lessonText(c)}`,
          ),
        ),
      ),
    };
    indexes.set(concepts, i);
  }
  return i;
};

/**
 * Conceitos que casam com o pedido, do mais ao menos provável. Título, apelidos e resumo decidem
 * quem casa; o texto da lição só desempata, senão uma palavra comum ("modelo", "receita") casaria
 * com qualquer coisa.
 */
export function matchConcepts(
  text: string,
  concepts: readonly Concept[] = CONCEPTS,
): { id: ConceptId; score: number }[] {
  const { head, body } = indexOf(concepts);
  const q = stem(text);
  const extra = new Map(bm25Search(body, q, concepts.length).map((r) => [r.id, r.score]));
  return bm25Search(head, q, concepts.length)
    .map((r) => ({ id: r.id as ConceptId, score: r.score + 0.25 * (extra.get(r.id) ?? 0) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, 3);
}

type Mode = 'ensinar' | 'praticar';

export function HomePage() {
  const curriculum = useCurriculum();
  const nav = useNavigate();
  const { goal, mastery, chooseGoal, measure, plan } = useLearner();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Mode>('ensinar');
  const [options, setOptions] = useState<ConceptId[]>();
  const [notFound, setNotFound] = useState(false);
  const [asked, setAsked] = useState('');
  const [thinking, setThinking] = useState(false);
  const [off, setOff] = useState<string>();
  const { engine, completer } = useEngine();
  const request = useRef(0);
  const mastered = useMemo(
    () =>
      new Set(
        curriculum.concepts.filter((c) => isMastered(mastery[c.id]?.pKnown ?? 0)).map((c) => c.id),
      ),
    [mastery, curriculum],
  );

  const start = (id: ConceptId) => {
    // praticar não troca o objetivo: chooseGoal recomeça o diagnóstico e descarta o plano
    if (mode === 'praticar') return nav(`/aprender/praticar?conceito=${id}`);
    // mesmo objetivo já em andamento: retoma em vez de apagar o diagnóstico ou o plano
    if (goal === id && measure) return nav('/aprender/medir');
    if (goal === id && plan) return nav('/aprender/plano');
    chooseGoal(id);
    nav('/aprender/medir');
  };

  const submit = async () => {
    const q = text.trim();
    if (!q || thinking) return;
    const hits = matchConcepts(q, curriculum.concepts);
    setAsked(q);
    setOff(undefined);
    setNotFound(false);
    setOptions(undefined);
    // um vencedor claro vai direto, sem gastar uma chamada ao modelo
    if (hits.length === 1 || (hits.length > 1 && hits[0]!.score >= hits[1]!.score * 1.5))
      return start(hits[0]!.id);
    const fallback = () => {
      setNotFound(hits.length === 0);
      setOptions(hits.length ? hits.map((h) => h.id) : undefined);
    };
    if (!completer) return fallback();
    // sem palavras-chave ou com empate: o modelo ativo entende a pergunta
    const mine = ++request.current;
    setThinking(true);
    const route = await routeQuestion(
      q,
      curriculum.concepts,
      completer,
      timeoutSignal(engine === 'api' ? API_JUDGE_TIMEOUT_MS : CLI_JUDGE_TIMEOUT_MS),
    );
    if (mine !== request.current) return; // o aluno já mudou o texto
    setThinking(false);
    if (route?.kind === 'concept') return start(route.id);
    if (route?.kind === 'open') return setNotFound(true);
    if (route?.kind === 'off') return setOff(route.reason);
    fallback();
  };

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col justify-center md:min-h-[calc(100dvh-5rem)]">
      <h1 className="sr-only">AI Engineering Lab</h1>

      <div className="mx-auto w-full max-w-xl text-fg-muted">
        <ConceptMap mastered={mastered} goal={goal} onPick={start} />
      </div>

      <div className="mx-auto w-full max-w-[720px]">
        <h2 className="font-display text-center text-[34px] leading-tight md:text-[44px]">
          O que vamos aprender hoje?
        </h2>
        <p className="mx-auto mt-2 max-w-[52ch] text-center text-fg-muted">
          Primeiro eu meço o que você já sabe, depois monto uma trilha só com o que falta. Os temas
          do curso rodam de graça no seu navegador, e temas novos usam o modelo de IA que você
          configurar.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="composer mt-7 rounded-xl border border-border bg-surface p-3 shadow-pop transition-[border-color,box-shadow] duration-200"
        >
          <label htmlFor="pedido" className="sr-only">
            O que você quer aprender?
          </label>
          <textarea
            id="pedido"
            rows={2}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOptions(undefined);
              setNotFound(false);
              setOff(undefined);
              if (thinking) {
                request.current++;
                setThinking(false);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder="Ex.: como dividir documentos para um RAG"
            className="block max-h-48 min-h-14 w-full resize-none bg-transparent px-2 py-1.5 text-[16px] text-fg outline-none placeholder:text-fg-muted"
          />
          <div className="mt-2 flex items-center gap-2">
            <div
              role="radiogroup"
              aria-label="Modo"
              onKeyDown={(e) => {
                // padrão de rádio: setas movem a escolha e o foco; só a opção ativa é parada de Tab
                const dir =
                  e.key === 'ArrowRight' || e.key === 'ArrowDown'
                    ? 1
                    : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                      ? -1
                      : 0;
                if (!dir) return;
                e.preventDefault();
                const next =
                  MODES[
                    (MODES.findIndex(([m]) => m === mode) + dir + MODES.length) % MODES.length
                  ]![0];
                setMode(next);
                e.currentTarget.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus();
              }}
              className="flex rounded-full bg-surface-2 p-0.5"
            >
              {MODES.map(([m, label, Icon]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  data-mode={m}
                  tabIndex={mode === m ? 0 : -1}
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors ${
                    mode === m
                      ? 'bg-surface font-medium text-fg shadow-card'
                      : 'text-fg-muted hover:text-fg'
                  }`}
                >
                  <Icon aria-hidden size={14} strokeWidth={1.75} />
                  {label}
                </button>
              ))}
            </div>
            <ModelMenu />
            <button
              type="submit"
              disabled={!text.trim() || thinking}
              aria-busy={thinking}
              className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-fg transition-[background-color,opacity] hover:bg-accent-hover disabled:bg-surface-3 disabled:text-fg-muted sm:ml-0"
            >
              <ArrowUp aria-hidden size={18} strokeWidth={1.75} />
              <span className="sr-only">Começar</span>
            </button>
          </div>
        </form>

        <div aria-live="polite" className="mt-3 min-h-6 text-center text-sm">
          {thinking && <p className="text-fg-muted">Entendendo sua pergunta…</p>}
          {off && (
            <p className="text-fg-muted">
              {off} Pergunte sobre agentes, RAG, LLMs ou outro tema de engenharia de IA.
            </p>
          )}
          {options && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-fg-muted">Você quis dizer:</span>
              {options.map((id) => (
                <button
                  key={id}
                  className={`${chip} border-accent/40 text-fg`}
                  onClick={() => start(id)}
                >
                  {curriculum.byId.get(id)!.title}
                </button>
              ))}
            </div>
          )}
          {notFound && <OpenPrompt key={asked} topic={asked} onReady={start} />}
        </div>

        <ul
          aria-label="Sugestões"
          className="relative -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:justify-center md:overflow-visible md:px-0"
        >
          {curriculum.concepts.map((c) => (
            <li key={c.id}>
              <button
                className={`${chip} ${goal === c.id ? 'border-accent/60 text-fg' : ''}`}
                title={c.summary}
                onClick={() => start(c.id)}
              >
                <span className="sr-only">Quero aprender: </span>
                {c.title}
                {mastered.has(c.id) && (
                  <>
                    <Check aria-hidden size={14} className="text-ok" />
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
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-fg-muted transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-fg';

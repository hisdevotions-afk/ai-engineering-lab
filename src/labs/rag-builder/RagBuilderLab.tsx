import '@xyflow/react/dist/style.css';
import { Background, MarkerType, ReactFlow, type Edge } from '@xyflow/react';
import { useMemo, useState, type ReactNode } from 'react';
import { complete, isConfigured } from '@/llm/adapter';
import { useSettings } from '@/store/settings';
import { Badge, Button, Callout, CodeBlock, Segmented, Select, Slider, TextField } from '@/ui';
import { LabShell } from '@/ui/LabShell';
import type { ChunkStrategy } from '../core/chunkers';
import { KB_DOCS, KB_QUESTIONS } from '../core/kb';
import { DEFAULT_RAG, runRag, type RagConfig, type Retriever } from '../core/rag';
import { approxTokens } from '../core/text';
import { useEmitState } from '../shared/useLabState';
import type { LabProps } from '../types';
import { RagNode, type RagFlowNode } from './RagNode';
import type { RagBuilderInitial, RagBuilderState } from './state';

const nodeTypes = { rag: RagNode };
const RETRIEVER_NAMES: Record<Retriever, string> = {
  vector: 'Vetorial',
  bm25: 'BM25',
  hybrid: 'Híbrido (RRF)',
};
const ids = (xs: { id: string }[], n = 3) =>
  xs
    .slice(0, n)
    .map((x) => x.id)
    .join(', ') + (xs.length > n ? '…' : '');
const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n)}…` : s);

export function RagBuilderLab({ task, onStateChange }: LabProps) {
  const init = (task?.initialState ?? {}) as RagBuilderInitial;
  const [question, setQuestion] = useState(init.question ?? KB_QUESTIONS[0]!.question);
  const [chunker, setChunker] = useState<ChunkStrategy>(init.chunker ?? DEFAULT_RAG.chunker);
  const [chunkSize, setChunkSize] = useState(init.chunkSize ?? DEFAULT_RAG.chunkSize);
  const [retriever, setRetriever] = useState<Retriever>(init.retriever ?? 'vector');
  const [reranker, setReranker] = useState(init.reranker ?? false);
  const [topK, setTopK] = useState(init.topK ?? 3);
  const [selected, setSelected] = useState('generator');
  const [llmAnswer, setLlmAnswer] = useState<{ key: string; text: string } | null>(null);
  const [llmBusy, setLlmBusy] = useState(false);
  const [llmError, setLlmError] = useState('');
  const llm = useSettings((s) => s.llm);

  const cfg: RagConfig = useMemo(
    () => ({ ...DEFAULT_RAG, chunker, chunkSize, retriever, reranker, topK }),
    [chunker, chunkSize, retriever, reranker, topK],
  );
  const trace = useMemo(() => runRag(KB_DOCS, question, cfg), [question, cfg]);
  const known = KB_QUESTIONS.find((q) => q.question === question);
  const contextText = trace.finalIds
    .map((id) => trace.chunks.find((c) => c.id === id)?.text ?? '')
    .join(' ');
  const answerSupported = known ? contextText.includes(known.expected) : null;
  const key = JSON.stringify([question, cfg]);
  const usingLlm = llmAnswer?.key === key;
  const answer = usingLlm ? llmAnswer.text : trace.answer;

  useEmitState<RagBuilderState>(
    {
      retriever,
      reranker,
      topK,
      answer,
      question,
      chunker,
      chunkSize,
      contextIds: trace.finalIds,
      answerSupported,
    },
    onStateChange,
  );

  const nChars = KB_DOCS.reduce((n, d) => n + d.text.length, 0);
  const specs = [
    {
      id: 'docs',
      title: '1. Documentos',
      input: 'arquivos da base',
      output: `${KB_DOCS.length} docs (${nChars} car.)`,
      active: true,
    },
    {
      id: 'chunker',
      title: '2. Chunker',
      input: `${KB_DOCS.length} documentos`,
      output: `${trace.chunks.length} chunks (${chunker}, ${chunkSize} car.)`,
      active: true,
    },
    {
      id: 'embedder',
      title: '3. Embedder',
      input: `${trace.chunks.length} chunks`,
      output: `${trace.chunks.length} vetores didáticos de 256 números`,
      active: retriever !== 'bm25',
    },
    {
      id: 'retriever',
      title: '4. Retriever',
      input: 'pergunta + índice',
      output: `top-${trace.retrieved.length}: ${ids(trace.retrieved)}`,
      active: true,
    },
    {
      id: 'reranker',
      title: '5. Reranker',
      input: `${trace.retrieved.length} candidatos`,
      output: trace.reranked ? `reordenou: ${ids(trace.reranked)}` : 'passa direto',
      active: reranker,
    },
    {
      id: 'prompt',
      title: '6. Prompt',
      input: `${trace.finalIds.length} trechos`,
      output: `prompt de ≈${approxTokens(trace.prompt)} tokens`,
      active: true,
    },
    {
      id: 'generator',
      title: '7. Gerador',
      input: 'prompt',
      output: clip(answer, 55),
      active: true,
    },
  ];
  // serpentina em 3 colunas: 1→2→3 ↓ 4←5←6… (linha 2 corre da direita para a esquerda)
  const place = (i: number) => {
    if (i < 3) return { col: i, row: 0, reverse: false };
    if (i < 6) return { col: 5 - i, row: 1, reverse: true };
    return { col: 0, row: 2, reverse: false };
  };
  const nodes: RagFlowNode[] = specs.map((s, i) => {
    const p = place(i);
    return {
      id: s.id,
      type: 'rag',
      position: { x: p.col * 216, y: p.row * 140 },
      data: {
        title: s.title,
        input: s.input,
        output: s.output,
        active: s.active,
        selected: selected === s.id,
        reverse: p.reverse,
      },
      draggable: false,
      connectable: false,
      ariaLabel: `${s.title}. Entrada: ${s.input}. Saída: ${s.output}`,
    };
  });
  const edges: Edge[] = specs.slice(1).map((s, i) => {
    const a = place(i);
    const b = place(i + 1);
    const vertical = a.row !== b.row;
    return {
      id: `e${i}`,
      source: specs[i]!.id,
      target: s.id,
      sourceHandle: vertical ? 'b-out' : a.reverse ? 'l-out' : 'r-out',
      targetHandle: vertical ? 't-in' : b.reverse ? 'r-in' : 'l-in',
      animated: true,
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: 'var(--color-fg-muted)', strokeWidth: 2 },
    };
  });

  const askLlm = async () => {
    setLlmBusy(true);
    setLlmError('');
    try {
      setLlmAnswer({ key, text: await complete(llm, trace.prompt) });
    } catch (e) {
      setLlmError((e as Error).message || 'Falha ao chamar o LLM.');
    } finally {
      setLlmBusy(false);
    }
  };

  const detail: Record<string, ReactNode> = {
    docs: <p>{KB_DOCS.map((d) => d.title).join(' · ')}</p>,
    chunker: (
      <ol className="list-decimal pl-6 text-xs">
        {trace.chunks.slice(0, 6).map((c) => (
          <li key={c.id}>
            <code>{c.id}</code> — {c.text}
          </li>
        ))}
        {trace.chunks.length > 6 && (
          <li className="list-none text-fg-muted">… e mais {trace.chunks.length - 6} chunks</li>
        )}
      </ol>
    ),
    embedder: (
      <p>
        Cada chunk vira um vetor de 256 números por hashing de n-gramas (embedding didático,
        inferior a um modelo real). O BM25 não usa vetores.
      </p>
    ),
    retriever: (
      <ol className="list-decimal pl-6 text-xs">
        {trace.retrieved.map((r) => (
          <li key={r.id}>
            <code>{r.id}</code>{' '}
            <span className="font-mono text-fg-muted">{r.score.toFixed(3)}</span>
          </li>
        ))}
        {trace.retrieved.length === 0 && (
          <li className="list-none">Nenhum chunk combinou com a pergunta.</li>
        )}
      </ol>
    ),
    reranker: trace.reranked ? (
      <p className="text-xs">
        Antes:{' '}
        {trace.retrieved
          .slice(0, topK)
          .map((r) => r.id)
          .join(' → ')}
        <br />
        Depois:{' '}
        {trace.reranked
          .slice(0, topK)
          .map((r) => r.id)
          .join(' → ')}
      </p>
    ) : (
      <p>Desligado: os candidatos seguem na ordem do retriever.</p>
    ),
    prompt: <CodeBlock code={trace.prompt} language="text" label="Prompt enviado ao gerador" />,
    generator: (
      <div>
        <p className="font-medium">“{answer}”</p>
        <p className="mt-1 text-xs text-fg-muted">
          {usingLlm
            ? 'Resposta do LLM configurado.'
            : 'Gerador mock determinístico: devolve a sentença do contexto que mais combina com a pergunta.'}
        </p>
      </div>
    ),
  };
  const current = specs.find((s) => s.id === selected) ?? specs[6]!;

  return (
    <LabShell
      taskInstruction={task?.instruction}
      intro={
        <>
          <strong>RAG</strong> (geração aumentada por recuperação) busca trechos relevantes e os
          entrega ao modelo junto com a pergunta. Monte o pipeline: mude cada etapa e veja entrada e
          saída de cada nó. Clique num nó para ver o detalhe.
        </>
      }
      controls={
        <>
          <Select
            label="Pergunta"
            value={known ? question : ''}
            onChange={(e) => e.target.value && setQuestion(e.target.value)}
          >
            {!known && <option value="">— pergunta digitada —</option>}
            {KB_QUESTIONS.map((q) => (
              <option key={q.id} value={q.question}>
                {q.question}
              </option>
            ))}
          </Select>
          <TextField
            label="Ou escreva a sua"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Segmented
            label="Chunker"
            value={chunker}
            onChange={setChunker}
            options={[
              { value: 'fixed', label: 'Fixo' },
              { value: 'sentence', label: 'Sentença' },
              { value: 'recursive', label: 'Recursivo' },
            ]}
          />
          <Slider
            label="Tamanho do chunk"
            value={chunkSize}
            min={60}
            max={400}
            step={10}
            onChange={setChunkSize}
            unit=" car."
          />
          <Segmented
            label="Retriever"
            value={retriever}
            onChange={setRetriever}
            options={(Object.keys(RETRIEVER_NAMES) as Retriever[]).map((r) => ({
              value: r,
              label: RETRIEVER_NAMES[r],
            }))}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reranker}
              onChange={(e) => setReranker(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Usar reranker
          </label>
          <Slider
            label="Trechos no prompt (top-k)"
            value={topK}
            min={1}
            max={6}
            onChange={setTopK}
          />
        </>
      }
      visual={
        <div
          className="h-[440px] w-full rounded-md border border-border bg-surface-2"
          aria-label="Pipeline de RAG: clique em um nó para ver o detalhe"
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.1 }}
            nodesDraggable={false}
            nodesConnectable={false}
            panOnDrag={false}
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}
            preventScrolling={false}
            onNodeClick={(_, n) => setSelected(n.id)}
          >
            <Background gap={20} />
          </ReactFlow>
        </div>
      }
      reading={
        <>
          <p>
            Pergunta: <em>“{question}”</em> → {RETRIEVER_NAMES[retriever]}
            {reranker ? ' + reranker' : ''}, top-{topK}. Contexto no prompt:{' '}
            <code>{trace.finalIds.join(', ') || '(vazio)'}</code>.
          </p>
          {answerSupported !== null && (
            <p className="mt-1">
              {answerSupported ? (
                <Badge state="ok">O contexto contém a resposta esperada</Badge>
              ) : (
                <Badge state="danger">O contexto NÃO contém a resposta esperada</Badge>
              )}
            </p>
          )}
          <h3 className="mt-3 font-semibold">Detalhe: {current.title}</h3>
          <div className="mt-1">{detail[current.id]}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!isConfigured(llm) || llmBusy}
              onClick={askLlm}
            >
              {llmBusy ? 'Consultando…' : 'Gerar com LLM'}
            </Button>
            {!isConfigured(llm) && (
              <span className="text-xs text-fg-muted">
                Opcional: configure um LLM em “Config” para usar no lugar do gerador mock.
              </span>
            )}
          </div>
          {llmError && (
            <Callout kind="warning" title="Falha no LLM" className="mt-2">
              {llmError}
            </Callout>
          )}
        </>
      }
    />
  );
}

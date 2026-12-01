import { useMemo, useState } from 'react';
import { Badge, Button, Callout, Card, Segmented, Select, Slider, Tabs } from '@/ui';
import { LabShell } from '@/ui/LabShell';
import { AGENT_TASKS, runAgent } from '../core/agent';
import { runBench, type GeneratorKind } from '../core/evalbench';
import { DEFAULT_RAG, type Retriever } from '../core/rag';
import { useEmitState } from '../shared/useLabState';
import type { LabProps } from '../types';
import type { AgentsEvalInitial, AgentsEvalState } from './state';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const TOOL_ICON = { buscar: '🔎', calculadora: '🧮' } as const;

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${label}: ${pct(value)}`}>
      <span className="w-28 shrink-0 text-xs">{label}</span>
      <span className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
        <span className="block h-full rounded-full bg-accent" style={{ width: pct(value) }} />
      </span>
      <span className="w-10 text-right font-mono text-xs">{pct(value)}</span>
    </div>
  );
}

export function AgentsEvalLab({ task, onStateChange }: LabProps) {
  const init = (task?.initialState ?? {}) as AgentsEvalInitial;
  const [taskId, setTaskId] = useState(init.taskId ?? AGENT_TASKS[0]!.id);
  const [upTo, setUpTo] = useState(0);
  const [k, setK] = useState(init.k ?? 3);
  const [retriever, setRetriever] = useState<Retriever>(init.retriever ?? 'hybrid');
  const [generator, setGenerator] = useState<GeneratorKind>(init.generator ?? 'fiel');
  const [reranker, setReranker] = useState(false);
  const [tab, setTab] = useState<'agente' | 'bancada'>('agente');

  const agentTask = AGENT_TASKS.find((t) => t.id === taskId) ?? AGENT_TASKS[0]!;
  const run = useMemo(() => runAgent(agentTask, upTo), [agentTask, upTo]);
  const bench = useMemo(
    () => runBench({ ...DEFAULT_RAG, retriever, reranker, topK: k }, generator),
    [retriever, reranker, k, generator],
  );
  const total = agentTask.script.length;

  useEmitState<AgentsEvalState>(
    {
      steps: run.steps.length,
      tools: run.steps.flatMap((s) => (s.action ? [s.action.tool] : [])),
      finalAnswer: run.finalAnswer,
      precisionAtK: Math.round(bench.precision * 1000) / 1000,
      recallAtK: Math.round(bench.recall * 1000) / 1000,
      faithfulness: Math.round(bench.faithfulness * 1000) / 1000,
      k,
      retriever,
      generator,
      taskId,
    },
    onStateChange,
  );

  const agentTab = (
    <div className="flex flex-col gap-3">
      <Callout kind="warning" title="Agente simulado">
        O raciocínio segue um roteiro fixo, mas as ferramentas (busca na base e calculadora)
        executam de verdade. Um agente real decide cada passo com um LLM; o laço é o mesmo: pensar →
        agir → observar.
      </Callout>
      <ol aria-label="Trace do agente" className="flex flex-col gap-2">
        {run.steps.map((s, i) => (
          <li key={i}>
            <Card as="article" className="!p-3">
              <p className="text-xs font-semibold text-fg-muted">Passo {i + 1}</p>
              <p className="text-sm">
                <strong>💭 Pensamento:</strong> {s.thought}
              </p>
              {s.action && (
                <>
                  <p className="text-sm">
                    <strong>{TOOL_ICON[s.action.tool]} Ação:</strong> <code>{s.action.tool}</code>(“
                    {s.action.input}”)
                  </p>
                  <p className="text-sm">
                    <strong>👁 Observação:</strong>{' '}
                    <span className="text-fg-muted">{s.observation}</span>
                  </p>
                </>
              )}
            </Card>
          </li>
        ))}
        {run.steps.length === 0 && (
          <li className="text-sm text-fg-muted">Nenhum passo ainda. Clique em “Próximo passo”.</li>
        )}
      </ol>
      {run.done && (
        <Callout kind="tip" title="Resposta final">
          {run.finalAnswer}
        </Callout>
      )}
    </div>
  );

  const benchTab = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Bar value={bench.precision} label={`precision@${k}`} />
        <Bar value={bench.recall} label={`recall@${k}`} />
        <Bar value={bench.faithfulness} label="fidelidade" />
        <Bar value={bench.accuracy} label="resposta certa" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Resultado por pergunta</caption>
          <thead className="text-xs text-fg-muted">
            <tr>
              <th scope="col" className="py-1">
                Pergunta
              </th>
              <th scope="col">Recuperou</th>
              <th scope="col">P@k</th>
              <th scope="col">R@k</th>
              <th scope="col">Fiel.</th>
            </tr>
          </thead>
          <tbody>
            {bench.rows.map((r) => (
              <tr key={r.question.id} className="border-t border-border align-top">
                <th scope="row" className="py-1 pr-2 font-normal">
                  {r.question.question}
                </th>
                <td className="pr-2 font-mono text-xs">
                  {r.docs.map((d) => (r.question.relevant.includes(d) ? `✓${d}` : d)).join(' ')}
                </td>
                <td>{pct(r.precision)}</td>
                <td>{pct(r.recall)}</td>
                <td>{pct(r.faithfulness)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Callout kind="concept" title="Como ler">
        <strong>precision@k</strong>: dos k documentos trazidos, quantos eram relevantes.{' '}
        <strong>recall@k</strong>: dos relevantes, quantos vieram. <strong>fidelidade</strong>: a
        resposta só diz o que está no contexto? (aqui medida por um proxy simples; em produção
        usa-se um juiz LLM.)
      </Callout>
    </div>
  );

  return (
    <LabShell
      taskInstruction={task?.instruction}
      intro={
        <>
          Duas coisas separam uma demo de um sistema confiável: entender o{' '}
          <strong>laço do agente</strong> (pensar, usar uma ferramenta, observar) e{' '}
          <strong>medir</strong> se a recuperação e a resposta estão boas, em vez de olhar um
          exemplo só.
        </>
      }
      controls={
        <>
          {tab === 'agente' ? (
            <>
              <h3 className="text-sm font-semibold">Agente ReAct</h3>
              <Select
                label="Tarefa"
                value={taskId}
                onChange={(e) => {
                  setTaskId(e.target.value);
                  setUpTo(0);
                }}
              >
                {AGENT_TASKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.question}
                  </option>
                ))}
              </Select>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={upTo >= total} onClick={() => setUpTo((n) => n + 1)}>
                  Próximo passo
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={upTo >= total}
                  onClick={() => setUpTo(total)}
                >
                  Executar tudo
                </Button>
                <Button size="sm" variant="ghost" disabled={upTo === 0} onClick={() => setUpTo(0)}>
                  Reiniciar
                </Button>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-sm font-semibold">Bancada de avaliação</h3>
              <Segmented
                label="Retriever"
                value={retriever}
                onChange={setRetriever}
                options={[
                  { value: 'vector', label: 'Vetorial' },
                  { value: 'bm25', label: 'BM25' },
                  { value: 'hybrid', label: 'Híbrido' },
                ]}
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
              <Slider label="k" value={k} min={1} max={6} onChange={setK} />
              <Segmented
                label="Gerador"
                value={generator}
                onChange={setGenerator}
                options={[
                  { value: 'fiel', label: 'Fiel ao contexto' },
                  { value: 'inventa', label: 'Inventa' },
                ]}
              />
            </>
          )}
        </>
      }
      visual={
        <Tabs
          label="Agentes e avaliação"
          onChange={(id) => setTab(id === 'bancada' ? 'bancada' : 'agente')}
          items={[
            { id: 'agente', label: 'Agente ReAct', content: agentTab },
            { id: 'bancada', label: 'Bancada de avaliação', content: benchTab },
          ]}
        />
      }
      reading={
        <>
          <p>
            <strong>Agente:</strong> <em>“{agentTask.question}”</em> — {run.steps.length}/{total}{' '}
            passos, ferramentas usadas:{' '}
            {run.steps
              .filter((s) => s.action)
              .map((s) => s.action!.tool)
              .join(', ') || 'nenhuma'}
            .{' '}
            {run.done ? (
              <Badge state="ok">Concluído</Badge>
            ) : (
              <Badge state="neutral">Em andamento</Badge>
            )}
          </p>
          <p className="mt-2">
            <strong>Bancada</strong> ({bench.rows.length} perguntas, k={k}): precision@k{' '}
            {pct(bench.precision)}, recall@k {pct(bench.recall)}, fidelidade{' '}
            {pct(bench.faithfulness)}.
            {generator === 'inventa' &&
              bench.faithfulness < 0.8 &&
              ' Repare: a recuperação não mudou, mas a fidelidade caiu porque o gerador acrescenta algo que os documentos não dizem.'}
          </p>
        </>
      }
    />
  );
}

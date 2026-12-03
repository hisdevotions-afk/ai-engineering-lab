import '@xyflow/react/dist/style.css';
import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from '@xyflow/react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { isMastered } from '@/engine/mastery';
import { useLearner } from '@/store/learner';
import { btn, Card } from './parts';

const COL = 290;
const fmt = (t: number) => new Date(t).toLocaleDateString('pt-BR');

export function GraphPage() {
  const curriculum = useCurriculum();
  const { graph, mastery, goal } = useLearner();
  const claims = graph.nodes.filter((n) => n.kind === 'claim');

  const { nodes, edges } = useMemo(() => {
    const depth = new Map<string, number>();
    for (const id of curriculum.order) {
      const c = curriculum.byId.get(id)!;
      depth.set(
        id,
        c.prerequisites.length ? Math.max(...c.prerequisites.map((p) => depth.get(p)! + 1)) : 0,
      );
    }
    // Layout em camadas: uma coluna por profundidade de pré-requisito; dentro da coluna,
    // cada conceito é seguido das suas afirmações. A altura de cada caixa é estimada pelo
    // tamanho do texto, para nada se sobrepor.
    const NODE_W = 220;
    const CLAIM_W = 200;
    const lines = (text: string, perLine: number) => Math.max(1, Math.ceil(text.length / perLine));
    const colY = new Map<number, number>();
    const out: Node[] = [];
    for (const n of graph.nodes.filter((x) => x.kind === 'concept')) {
      const d = depth.get(n.conceptId!) ?? 0;
      let y = colY.get(d) ?? 0;
      const own = graph.nodes.filter((c) => c.kind === 'claim' && c.conceptId === n.conceptId);
      const m = mastery[n.conceptId!];
      const done = !!m && isMastered(m.pKnown);
      const label = `${n.label}${done ? ' ✓' : ''}`;
      const conceptH = 30 + lines(label, 20) * 20;
      out.push({
        id: n.id,
        position: { x: d * COL, y },
        data: { label },
        draggable: false,
        style: {
          width: NODE_W,
          boxSizing: 'border-box',
          minHeight: conceptH,
          border: `${n.id === goal ? 2 : 1}px solid ${
            n.id === goal
              ? 'var(--color-accent)'
              : done
                ? 'var(--color-ok)'
                : 'var(--color-border-strong)'
          }`,
          background: 'var(--color-surface)',
          color: 'var(--color-fg)',
          borderRadius: 8,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        },
      });
      y += conceptH + 16;
      for (const c of own) {
        const h = 28 + lines(c.label, 24) * 18;
        out.push({
          id: c.id,
          position: { x: d * COL + 20, y },
          data: { label: c.label },
          draggable: false,
          style: {
            width: CLAIM_W,
            boxSizing: 'border-box',
            minHeight: h,
            fontSize: 12,
            color: 'var(--color-fg)',
            background: 'var(--color-ok-bg)',
            border: '1px dashed var(--color-ok)',
            borderRadius: 8,
          },
        });
        y += h + 12;
      }
      colY.set(d, y + 24);
    }
    const e: Edge[] = graph.edges.map((x, i) => ({
      id: `e${i}`,
      source: x.from,
      target: x.to,
      markerEnd: { type: MarkerType.ArrowClosed },
      style:
        x.kind === 'prerequisite'
          ? { stroke: 'var(--color-border-strong)' }
          : { stroke: 'var(--color-ok)', strokeDasharray: '4 3' },
    }));
    return { nodes: out, edges: e };
  }, [graph, mastery, goal, curriculum]);

  const reviews = Object.values(mastery).filter((m) => m.attempts > 0);
  if (graph.nodes.length === 0)
    return (
      <Card>
        <h1 className="text-xl font-semibold tracking-tight">Seu grafo está vazio</h1>
        <p className="mt-2">
          Ele mostra o que você construiu: conceitos do seu plano e as afirmações que você formulou
          nas lições.
        </p>
        <Link to="/" className={`${btn} mt-3`}>
          Escolher objetivo
        </Link>
      </Card>
    );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Meu grafo de conhecimento</h1>
      <p className="text-fg-muted">
        Caixas de borda contínua são conceitos e suas dependências (linha contínua); o objetivo tem
        borda destacada e os dominados levam ✓. Caixas tracejadas em verde são o que você afirmou,
        ligadas pelo raciocínio (linha tracejada). Isto mostra o que foi construído, não notas.
      </p>
      <div
        className="h-[28rem] rounded-lg border border-border bg-surface"
        role="region"
        aria-label="Grafo de conceitos e afirmações do aluno"
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.15 }}
          minZoom={0.6}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <Card>
        <h2 className="text-lg font-semibold">Afirmações que você construiu</h2>
        {claims.length === 0 ? (
          <p className="mt-2 text-fg-muted">
            Ainda nenhuma: elas aparecem ao concluir lições e práticas.
          </p>
        ) : (
          <ul className="mt-2 space-y-2" data-testid="claims">
            {claims.map((c) => {
              const edge = graph.edges.find((e) => e.from === c.id);
              return (
                <li key={c.id} className="rounded-md border border-ok bg-ok-bg p-2">
                  <p>{c.label}</p>
                  <p className="text-xs text-fg-muted">
                    {curriculum.byId.get(c.conceptId!)?.title}
                    {edge?.reasoning ? ` · ${edge.reasoning}` : ''}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Próximas revisões</h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-fg-muted">
            Ainda nenhuma: as revisões são agendadas quando você pratica um conceito.
          </p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {reviews.map((m) => (
              <li key={m.conceptId}>
                {curriculum.byId.get(m.conceptId)?.title}: revisar em {fmt(m.nextReview)}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

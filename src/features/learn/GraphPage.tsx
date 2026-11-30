import '@xyflow/react/dist/style.css';
import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from '@xyflow/react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { curriculum } from '@/content';
import { isMastered } from '@/engine/mastery';
import { useLearner } from '@/store/learner';
import { btn, Card } from './parts';

const COL = 280;
const fmt = (t: number) => new Date(t).toLocaleDateString('pt-BR');

export function GraphPage() {
  const { graph, mastery } = useLearner();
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
    const colY = new Map<number, number>();
    const pos = new Map<string, { x: number; y: number }>();
    const out: Node[] = [];
    for (const n of graph.nodes.filter((x) => x.kind === 'concept')) {
      const d = depth.get(n.conceptId!) ?? 0;
      const y = colY.get(d) ?? 0;
      const own = graph.nodes.filter((c) => c.kind === 'claim' && c.conceptId === n.conceptId);
      pos.set(n.id, { x: d * COL, y });
      colY.set(d, y + 90 + own.length * 70);
      const m = mastery[n.conceptId!];
      out.push({
        id: n.id,
        position: { x: d * COL, y },
        data: { label: `${n.label}${m && isMastered(m.pKnown) ? ' ✓' : ''}` },
        style: {
          width: 220,
          border: `2px solid ${m && isMastered(m.pKnown) ? '#047857' : '#4338ca'}`,
          background: '#fff',
          borderRadius: 8,
          fontWeight: 600,
        },
      });
      own.forEach((c, i) =>
        out.push({
          id: c.id,
          position: { x: d * COL + 20, y: y + 80 + i * 70 },
          data: { label: c.label },
          style: {
            width: 200,
            fontSize: 12,
            background: '#ecfdf5',
            border: '1px solid #34d399',
            borderRadius: 8,
          },
        }),
      );
    }
    const e: Edge[] = graph.edges.map((x, i) => ({
      id: `e${i}`,
      source: x.from,
      target: x.to,
      markerEnd: { type: MarkerType.ArrowClosed },
      animated: x.kind === 'prerequisite',
      style:
        x.kind === 'prerequisite'
          ? { stroke: '#4338ca' }
          : { stroke: '#10b981', strokeDasharray: '4 3' },
    }));
    return { nodes: out, edges: e };
  }, [graph, mastery]);

  if (graph.nodes.length === 0)
    return (
      <Card>
        <h1 className="text-xl font-bold">Seu grafo está vazio</h1>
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
      <h1 className="text-2xl font-bold">Meu grafo de conhecimento</h1>
      <p className="text-slate-700">
        Em roxo, conceitos e suas dependências. Em verde, o que você afirmou e o raciocínio por
        trás. Isto mostra o que foi construído, não notas.
      </p>
      <div
        className="h-[28rem] rounded-lg border border-slate-300 bg-white"
        role="img"
        aria-label="Grafo de conceitos e afirmações do aluno"
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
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
          <p className="mt-2 text-slate-700">
            Ainda nenhuma: elas aparecem ao concluir lições e práticas.
          </p>
        ) : (
          <ul className="mt-2 space-y-2" data-testid="claims">
            {claims.map((c) => {
              const edge = graph.edges.find((e) => e.from === c.id);
              return (
                <li key={c.id} className="rounded-md border border-emerald-300 bg-emerald-50 p-2">
                  <p>{c.label}</p>
                  <p className="text-xs text-slate-600">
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
        <ul className="mt-2 space-y-1 text-sm">
          {Object.values(mastery)
            .filter((m) => m.attempts > 0)
            .map((m) => (
              <li key={m.conceptId}>
                {curriculum.byId.get(m.conceptId)?.title}: revisar em {fmt(m.nextReview)}
              </li>
            ))}
        </ul>
      </Card>
    </div>
  );
}

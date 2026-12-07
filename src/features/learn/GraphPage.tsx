import '@xyflow/react/dist/style.css';
import {
  Background,
  Controls,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { ideaView, type IdeaView } from '@/engine/knowledge';
import { isMastered } from '@/engine/mastery';
import { Segmented } from '@/ui/Segmented';
import { useLearner } from '@/store/learner';
import { btn, Card } from './parts';

const COL = 290;
const fmt = (t: number) => new Date(t).toLocaleDateString('pt-BR');

export function GraphPage() {
  const curriculum = useCurriculum();
  const { graph, mastery, goal, lessons } = useLearner();
  const claims = graph.nodes.filter((n) => n.kind === 'claim');
  const ideas = useMemo(() => ideaView(curriculum, graph), [curriculum, graph]);
  const [view, setView] = useState<'ideias' | 'conceitos'>(() =>
    graph.learned.length ? 'ideias' : 'conceitos',
  );
  const flow = useMemo(() => ideaFlow(ideas), [ideas]);
  const nameOf = (id: string) => ideas.ideas.find((i) => i.id === id)?.name ?? id;
  const readings = Object.values(lessons).filter((l) => l.readings?.length);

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
  if (graph.nodes.length === 0 && graph.learned.length === 0)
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
      <Segmented
        label="Ver"
        value={view}
        onChange={setView}
        options={[
          { value: 'ideias', label: 'Ideias e derivações' },
          { value: 'conceitos', label: 'Conceitos' },
        ]}
      />
      <p className="text-fg-muted">
        {view === 'ideias'
          ? 'Cada caixa é uma ideia que uma lição ensinou. As setas mostram de onde ela deriva: fundamentos à esquerda, o que se deduz deles à direita. Quando duas ou mais premissas só levam à conclusão juntas, elas se encontram num ponto antes da seta. Aqui ficam as ideias, não notas sobre você.'
          : 'Caixas de borda contínua são conceitos e suas dependências (linha contínua); o objetivo tem borda destacada e os dominados levam ✓. Caixas tracejadas em verde são o que você afirmou, ligadas pelo raciocínio (linha tracejada).'}
      </p>
      {view === 'ideias' && ideas.ideas.length === 0 ? (
        <Card>
          <p>As ideias aparecem aqui quando você conclui uma lição.</p>
        </Card>
      ) : (
        <div
          className="h-[28rem] rounded-lg border border-border bg-surface"
          role="region"
          aria-label={
            view === 'ideias'
              ? 'Grafo de ideias e derivações'
              : 'Grafo de conceitos e afirmações do aluno'
          }
        >
          <ReactFlow
            key={view}
            nodes={view === 'ideias' ? flow.nodes : nodes}
            edges={view === 'ideias' ? flow.edges : edges}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            minZoom={view === 'ideias' ? 0.15 : 0.6}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            proOptions={{ hideAttribution: true }}
          >
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      )}
      {view === 'ideias' && ideas.ideas.length > 0 && (
        <>
          <Card>
            <h2 className="text-lg font-semibold">Derivações</h2>
            {ideas.chains.length === 0 ? (
              <p className="mt-2 text-fg-muted">
                Ainda nenhuma completa: elas aparecem quando você tem as premissas e a conclusão.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5" data-testid="chains">
                {ideas.chains.map((ch) => (
                  <li key={`${ch.premises.join('+')}>${ch.conclusion}`}>
                    {ch.premises.map(nameOf).join(' + ')} ⇒ <strong>{nameOf(ch.conclusion)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="text-lg font-semibold">Ideias, por lição</h2>
            <div className="mt-2 space-y-2" data-testid="ideas">
              {[...new Set(ideas.ideas.map((i) => i.conceptId))].map((cid) => {
                const own = ideas.ideas.filter((i) => i.conceptId === cid);
                return (
                  <details key={cid} className="rounded-md border border-border px-3 py-2">
                    <summary className="cursor-pointer font-medium">
                      {curriculum.byId.get(cid)?.title}{' '}
                      <span className="font-normal text-fg-muted">
                        · {own.length} {own.length === 1 ? 'ideia' : 'ideias'}
                        {own[0]!.at ? `, ${fmt(own[0]!.at)}` : ''}
                      </span>
                    </summary>
                    <dl className="mt-2 space-y-2">
                      {own.map((i) => (
                        <div key={i.id}>
                          <dt className="text-sm font-medium">{i.name}</dt>
                          <dd className="text-sm text-fg-muted">{i.statement}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                );
              })}
            </div>
          </Card>
        </>
      )}
      {readings.length > 0 && (
        <Card>
          <h2 className="text-lg font-semibold">O que você pensou lendo</h2>
          <ul className="mt-2 space-y-2">
            {readings.map((l) => (
              <li key={l.conceptId}>
                <p className="text-sm font-medium">{curriculum.byId.get(l.conceptId)?.title}</p>
                {l.readings!.map((r, k) => (
                  <p key={k} className="text-sm text-fg-muted">
                    “{r.text}”
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </Card>
      )}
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

const IDEA_W = 230;

/**
 * Layout em camadas pela profundidade de derivação. Premissas conjuntas passam por um ponto de
 * junção antes da seta: juntas implicam a conclusão, separadas não.
 */
function ideaFlow(view: IdeaView): { nodes: Node[]; edges: Edge[] } {
  const lines = (text: string, perLine: number) => Math.max(1, Math.ceil(text.length / perLine));
  const colY = new Map<number, number>();
  const pos = new Map<string, { x: number; y: number }>();
  const nodes: Node[] = [];
  for (const i of [...view.ideas].sort((a, b) => a.depth - b.depth)) {
    const y = colY.get(i.depth) ?? 0;
    const h = 34 + lines(i.name, 24) * 18;
    const p = { x: i.depth * COL, y };
    pos.set(i.id, p);
    nodes.push({
      id: i.id,
      position: p,
      data: { label: i.name },
      draggable: false,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      style: {
        width: IDEA_W,
        boxSizing: 'border-box',
        minHeight: h,
        fontSize: 13,
        fontWeight: 600,
        color: 'var(--color-fg)',
        background: 'var(--color-surface)',
        border: `1px solid ${i.depth === 0 ? 'var(--color-accent)' : 'var(--color-border-strong)'}`,
        borderRadius: 8,
      },
    });
    colY.set(i.depth, y + h + 16);
  }
  const arrow = { type: MarkerType.ArrowClosed };
  const stroke = { stroke: 'var(--color-border-strong)' };
  const edges: Edge[] = [];
  view.chains.forEach((ch, k) => {
    if (ch.premises.length === 1) {
      edges.push({
        id: `c${k}`,
        source: ch.premises[0]!,
        target: ch.conclusion,
        markerEnd: arrow,
        style: stroke,
      });
      return;
    }
    const to = pos.get(ch.conclusion)!;
    const j = `j${k}`;
    nodes.push({
      id: j,
      position: { x: to.x - 40, y: to.y + 14 },
      data: { label: '' },
      draggable: false,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      ariaLabel: 'premissas usadas juntas',
      style: {
        width: 10,
        height: 10,
        padding: 0,
        borderRadius: 5,
        background: 'var(--color-fg-muted)',
        border: 'none',
      },
    });
    for (const p of ch.premises)
      edges.push({ id: `${j}-${p}`, source: p, target: j, style: stroke });
    edges.push({
      id: `${j}-out`,
      source: j,
      target: ch.conclusion,
      markerEnd: arrow,
      style: stroke,
    });
  });
  return { nodes, edges };
}

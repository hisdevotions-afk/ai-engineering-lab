import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCurriculum } from '@/content/registry';
import { conceptStatus, ideaView, type ConceptStatus, type IdeaView } from '@/engine/knowledge';
import type { ConceptId } from '@/engine/types';
import { ForceGraph, type GraphLink, type GraphNode } from '@/ui/ForceGraph';
import { Segmented } from '@/ui/Segmented';
import { useLearner } from '@/store/learner';
import { btn, Card } from './parts';

const fmt = (t: number) => new Date(t).toLocaleDateString('pt-BR');

const STATUS: Record<ConceptStatus, { color: string; label: string }> = {
  dominado: { color: 'var(--color-ok)', label: 'Aprendido e dominado' },
  estudando: { color: 'var(--color-warn)', label: 'Em estudo agora' },
  fraco: { color: 'var(--color-danger)', label: 'Precisa melhorar' },
  fora: { color: 'var(--color-fg-muted)', label: 'Ainda não estudado' },
};

export function GraphPage() {
  const curriculum = useCurriculum();
  const { graph, mastery, goal, lessons, findings, plan } = useLearner();
  const colorOf = useCallback(
    (id: ConceptId) => STATUS[conceptStatus(id, mastery, findings, plan, goal)].color,
    [mastery, findings, plan, goal],
  );
  const claims = graph.nodes.filter((n) => n.kind === 'claim');
  const ideas = useMemo(() => ideaView(curriculum, graph), [curriculum, graph]);
  const [view, setView] = useState<'ideias' | 'conceitos'>(() =>
    graph.learned.length ? 'ideias' : 'conceitos',
  );
  const flow = useMemo(() => ideaGraph(ideas, colorOf), [ideas, colorOf]);
  const nameOf = (id: string) => ideas.ideas.find((i) => i.id === id)?.name ?? id;
  const readings = Object.values(lessons).filter((l) => l.readings?.length);

  const { nodes, edges } = useMemo(() => {
    const out: GraphNode[] = graph.nodes.map((n) =>
      n.kind === 'claim'
        ? {
            id: n.id,
            label: n.label,
            color: colorOf(n.conceptId!),
            size: 3.5,
            hollow: true,
            quiet: true,
          }
        : { id: n.id, label: n.label, size: 6, color: colorOf(n.conceptId!), ring: n.id === goal },
    );
    const e: GraphLink[] = graph.edges.map((x) => ({
      source: x.from,
      target: x.to,
      dashed: x.kind !== 'prerequisite',
    }));
    return { nodes: out, edges: e };
  }, [graph, goal, colorOf]);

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
          ? 'Cada ponto é uma ideia que uma lição ensinou, na cor do conceito de onde veio, e os fundamentos aparecem maiores. A seta vai da ideia de origem para a que deriva dela; quando duas premissas só levam à conclusão juntas, elas se encontram num ponto pequeno antes da seta. Passe o mouse num ponto para destacar as ligações, arraste para mover e use a roda do mouse para dar zoom.'
          : 'Os pontos cheios são conceitos, e a linha contínua liga cada um ao que ele exige; o objetivo tem contorno. Os anéis são as afirmações que você escreveu, na cor do conceito e ligadas a ele por linha tracejada, e o texto aparece quando você passa o mouse. Quanto mais ligações, maior o ponto.'}
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Legenda das cores">
        {Object.values(STATUS).map((st) => (
          <li key={st.label} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: st.color }} />
            {st.label}
          </li>
        ))}
      </ul>
      {view === 'ideias' && ideas.ideas.length === 0 ? (
        <Card>
          <p>As ideias aparecem aqui quando você conclui uma lição.</p>
        </Card>
      ) : (
        <ForceGraph
          key={view}
          nodes={view === 'ideias' ? flow.nodes : nodes}
          links={view === 'ideias' ? flow.links : edges}
          ariaLabel={
            view === 'ideias'
              ? 'Grafo de ideias e derivações'
              : 'Grafo de conceitos e afirmações do aluno'
          }
        />
      )}
      {view === 'ideias' && ideas.ideas.length > 0 && (
        <>
          <Card>
            <h2 className="text-lg font-semibold">Derivações</h2>
            {ideas.chains.length === 0 ? (
              <p className="mt-2 text-fg-muted">
                Nenhuma completa ainda. Uma derivação aparece quando você já aprendeu as premissas e
                a conclusão.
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
            Nenhuma ainda. Elas aparecem quando você conclui lições e práticas.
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
            Nenhuma ainda. A revisão de um conceito é agendada quando você o pratica.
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

/**
 * Ideias são nós e derivações são arestas. Premissas conjuntas passam por um ponto de junção sem
 * rótulo antes da conclusão: juntas implicam a conclusão, separadas não.
 */
function ideaGraph(
  view: IdeaView,
  colorOf: (conceptId: ConceptId) => string,
): { nodes: GraphNode[]; links: GraphLink[] } {
  const nodes: GraphNode[] = view.ideas.map((i) => ({
    id: i.id,
    label: i.name,
    title: `${i.name}: ${i.statement}`,
    size: i.depth === 0 ? 6.5 : 5,
    color: colorOf(i.conceptId),
  }));
  const links: GraphLink[] = [];
  view.chains.forEach((ch, k) => {
    if (ch.premises.length === 1) {
      links.push({ source: ch.premises[0]!, target: ch.conclusion });
      return;
    }
    const j = `j${k}`;
    nodes.push({
      id: j,
      label: '',
      title: 'premissas usadas juntas',
      size: 1.5,
      color: 'var(--color-fg-muted)',
    });
    for (const p of ch.premises) links.push({ source: p, target: j });
    links.push({ source: j, target: ch.conclusion });
  });
  return { nodes, links };
}

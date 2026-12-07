import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';

export interface GraphNode {
  id: string;
  label: string;
  /** Texto completo no hover, quando o rótulo é encurtado. */
  title?: string;
  color: string;
  /** Raio base; cresce com o número de ligações, como no Obsidian. */
  size?: number;
  hollow?: boolean;
  /** Contorno de destaque, para o nó principal. */
  ring?: boolean;
  /** Rótulo só com o nó em foco. */
  quiet?: boolean;
}

export interface GraphLink {
  source: string;
  target: string;
  dashed?: boolean;
}

type SimNode = GraphNode & SimulationNodeDatum & { r: number };
type View = { x: number; y: number; k: number };
type SimLink = SimulationLinkDatum<SimNode> & { dashed?: boolean };

const MAX_LABEL = 34;
const short = (s: string) => (s.length > MAX_LABEL ? `${s.slice(0, MAX_LABEL - 1)}…` : s);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Grafo de forças no estilo do Obsidian: nós se repelem, ligações puxam, arrastar move o nó,
 * roda do mouse dá zoom, arrastar o fundo move a vista e passar o mouse destaca os vizinhos.
 */
export function ForceGraph({
  nodes,
  links,
  ariaLabel,
}: {
  nodes: GraphNode[];
  links: GraphLink[];
  ariaLabel: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Sem interação a vista acompanha o grafo; ao mover ou dar zoom, passa a ser do usuário.
  const [own, setOwn] = useState<{ sim: unknown; v: View } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [, redraw] = useState(0);
  const drag = useRef<
    { kind: 'pan'; x: number; y: number } | { kind: 'node'; node: SimNode; moved: boolean } | null
  >(null);

  const sim = useMemo(() => {
    const degree = new Map<string, number>();
    for (const l of links) {
      degree.set(l.source, (degree.get(l.source) ?? 0) + 1);
      degree.set(l.target, (degree.get(l.target) ?? 0) + 1);
    }
    const ns: SimNode[] = nodes.map((n) => ({
      ...n,
      r: (n.size ?? 5) + Math.sqrt(degree.get(n.id) ?? 0) * 2,
    }));
    const ls: SimLink[] = links.map((l) => ({ ...l }));
    const s = forceSimulation(ns)
      .force(
        'link',
        forceLink<SimNode, SimLink>(ls)
          .id((d) => d.id)
          .distance(70)
          .strength(0.5),
      )
      .force('charge', forceManyBody().strength(-300))
      .force('x', forceX().strength(0.06))
      .force('y', forceY().strength(0.06))
      .force(
        'collide',
        forceCollide<SimNode>((d) => d.r + 14),
      )
      .stop();
    // Aquece antes do primeiro quadro para a vista caber no grafo já espalhado.
    s.tick(120);
    return { s, ns, ls };
  }, [nodes, links]);

  const neighbors = useMemo(() => {
    if (!hover) return null;
    const set = new Set([hover]);
    for (const l of sim.ls) {
      const a = (l.source as SimNode).id;
      const b = (l.target as SimNode).id;
      if (a === hover) set.add(b);
      if (b === hover) set.add(a);
    }
    return set;
  }, [hover, sim]);

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const view = own?.sim === sim ? own.v : fitView(sim.ns, size.w, size.h);
  const setView = (f: (v: View) => View) => setOwn({ sim, v: f(view) });

  useEffect(() => {
    const { s } = sim;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    s.on('tick', () => redraw((t) => t + 1))
      .alpha(0.3)
      .restart();
    return () => void s.stop().on('tick', null);
  }, [sim]);

  // Zoom no ponto do cursor. Ouvinte nativo porque o onWheel do React é passivo.
  useEffect(() => {
    const el = box.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left - rect.width / 2;
      const py = e.clientY - rect.top - rect.height / 2;
      const k = clamp(view.k * Math.exp(-e.deltaY * 0.0015), 0.2, 4);
      setOwn({
        sim,
        v: { k, x: px - ((px - view.x) * k) / view.k, y: py - ((py - view.y) * k) / view.k },
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [view, sim]);

  const toWorld = (e: PointerEvent) => {
    const rect = box.current!.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left - rect.width / 2 - view.x) / view.k,
      y: (e.clientY - rect.top - rect.height / 2 - view.y) / view.k,
    };
  };

  const onDown = (e: PointerEvent, node?: SimNode) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    e.stopPropagation();
    if (node) {
      drag.current = { kind: 'node', node, moved: false };
      node.fx = node.x;
      node.fy = node.y;
      sim.s.alphaTarget(0.3).restart();
    } else drag.current = { kind: 'pan', x: e.clientX, y: e.clientY };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'pan') {
      setView((v) => ({ ...v, x: v.x + e.clientX - d.x, y: v.y + e.clientY - d.y }));
      drag.current = { kind: 'pan', x: e.clientX, y: e.clientY };
    } else {
      const p = toWorld(e);
      d.node.fx = p.x;
      d.node.fy = p.y;
      d.moved = true;
      redraw((t) => t + 1);
    }
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind !== 'node') return;
    d.node.fx = d.node.fy = null;
    sim.s.alphaTarget(0);
  };

  // Texto só aparece com zoom suficiente, como no Obsidian; o nó em foco e vizinhos sempre.
  const labelOpacity = clamp((view.k - 0.55) / 0.4, 0, 1);
  const lit = (id: string) => !neighbors || neighbors.has(id);

  return (
    <div
      ref={box}
      role="region"
      aria-label={ariaLabel}
      className="relative h-[32rem] cursor-grab touch-none overflow-hidden rounded-lg border border-border bg-surface select-none active:cursor-grabbing"
    >
      <svg
        width="100%"
        height="100%"
        onPointerDown={(e) => onDown(e)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          {(['muted', 'lit'] as const).map((m) => (
            <marker
              key={m}
              id={`arrow-${m}`}
              viewBox="0 0 10 10"
              refX="10"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path
                d="M0,0 L10,5 L0,10 z"
                style={{
                  fill: m === 'lit' ? 'var(--color-accent)' : 'var(--color-border-strong)',
                }}
              />
            </marker>
          ))}
        </defs>
        <g transform={`translate(${size.w / 2 + view.x},${size.h / 2 + view.y}) scale(${view.k})`}>
          {sim.ls.map((l, i) => {
            const a = l.source as SimNode;
            const b = l.target as SimNode;
            const on = !!hover && (a.id === hover || b.id === hover);
            const dx = b.x! - a.x!;
            const dy = b.y! - a.y!;
            const len = Math.hypot(dx, dy) || 1;
            const end = b.r + 2;
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x! - (dx / len) * end}
                y2={b.y! - (dy / len) * end}
                markerEnd={`url(#arrow-${on ? 'lit' : 'muted'})`}
                strokeDasharray={l.dashed ? '4 3' : undefined}
                style={{
                  stroke: on ? 'var(--color-accent)' : 'var(--color-border-strong)',
                  strokeWidth: (on ? 1.6 : 1) / Math.sqrt(view.k),
                  opacity: !hover || on ? 1 : 0.15,
                  transition: 'opacity 150ms',
                }}
              />
            );
          })}
          {sim.ns.map((n) => {
            const on = lit(n.id);
            return (
              <g
                key={n.id}
                transform={`translate(${n.x},${n.y})`}
                className="cursor-pointer"
                style={{ opacity: on ? 1 : 0.2, transition: 'opacity 150ms' }}
                onPointerDown={(e) => onDown(e, n)}
                onPointerEnter={() => !drag.current && setHover(n.id)}
                onPointerLeave={() => !drag.current && setHover(null)}
              >
                <title>{n.title ?? n.label}</title>
                <circle
                  r={n.r}
                  style={{
                    fill: n.hollow ? 'var(--color-surface)' : n.color,
                    stroke:
                      n.id === hover ? 'var(--color-accent)' : n.ring ? 'var(--color-fg)' : n.color,
                    strokeWidth: n.hollow || n.ring || n.id === hover ? 2 : 0,
                  }}
                />
                {n.label && (
                  <text
                    y={n.r + 12}
                    textAnchor="middle"
                    className="pointer-events-none"
                    style={{
                      fill: 'var(--color-fg)',
                      fontSize: 11,
                      opacity: hover ? (on ? 1 : 0) : n.quiet ? 0 : labelOpacity,
                      transition: 'opacity 150ms',
                    }}
                  >
                    {short(n.label)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <button
        type="button"
        onClick={() => setOwn(null)}
        className="absolute right-2 bottom-2 rounded-md border border-border bg-surface px-2 py-1 text-xs text-fg-muted hover:text-fg"
      >
        Centralizar
      </button>
    </div>
  );
}

function fitView(ns: SimNode[], w: number, h: number): View {
  if (!w || !ns.length) return { x: 0, y: 0, k: 1 };
  const xs = ns.map((n) => n.x!);
  const ys = ns.map((n) => n.y!);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = clamp(Math.min(w / (x1 - x0 + 160), h / (y1 - y0 + 120)), 0.2, 1.2);
  return { k, x: -((x0 + x1) / 2) * k, y: -((y0 + y1) / 2) * k };
}

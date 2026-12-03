import { useMemo } from 'react';
import { useCurriculum } from '@/content/registry';
import type { Concept, ConceptId } from '@/engine/types';

const W = 800;
const H = 460;

/** Camada = maior distância até um conceito sem pré-requisitos. */
function layout(CONCEPTS: readonly Concept[]) {
  const depth = new Map<string, number>();
  const d = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!;
    const c = CONCEPTS.find((x) => x.id === id)!;
    const v = c.prerequisites.length ? 1 + Math.max(...c.prerequisites.map(d)) : 0;
    depth.set(id, v);
    return v;
  };
  CONCEPTS.forEach((c) => d(c.id));
  const maxD = Math.max(...depth.values());
  const layers = new Map<number, string[]>();
  for (const c of CONCEPTS)
    layers.set(depth.get(c.id)!, [...(layers.get(depth.get(c.id)!) ?? []), c.id]);
  const pos = new Map<string, { x: number; y: number }>();
  for (const [l, ids] of layers)
    ids.forEach((id, i) => {
      // leve deslocamento alternado: lê como constelação, não como tabela
      const wobble = (l % 2 ? 1 : -1) * 22 + (i % 2 ? 14 : -14);
      pos.set(id, {
        x: 80 + (l / Math.max(1, maxD)) * (W - 160),
        y: ((i + 1) / (ids.length + 1)) * H + wobble,
      });
    });
  return pos;
}

/** Mapa dos conceitos e seus pré-requisitos. Clique num ponto para começar por ele. */
export function ConceptMap({
  mastered,
  goal,
  onPick,
}: {
  mastered: Set<ConceptId>;
  goal?: ConceptId;
  onPick: (id: ConceptId) => void;
}) {
  const CONCEPTS = useCurriculum().concepts;
  const pos = useMemo(() => layout(CONCEPTS), [CONCEPTS]);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full max-w-3xl"
      role="group"
      aria-label="Mapa de conceitos: cada ponto é um conceito, as linhas ligam pré-requisitos"
    >
      <defs>
        <marker
          id="seta"
          viewBox="0 0 6 6"
          refX="9"
          refY="3"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M0,0 L6,3 L0,6 z" className="fill-fg-muted" />
        </marker>
      </defs>
      {CONCEPTS.flatMap((c) =>
        c.prerequisites.map((p) => {
          const a = pos.get(p)!;
          const b = pos.get(c.id)!;
          return (
            <line
              key={`${p}-${c.id}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="stroke-border-strong"
              strokeWidth={1}
              markerEnd="url(#seta)"
            />
          );
        }),
      )}
      {CONCEPTS.map((c) => {
        const { x, y } = pos.get(c.id)!;
        const isGoal = goal === c.id;
        const done = mastered.has(c.id);
        return (
          <g
            key={c.id}
            role="button"
            tabIndex={0}
            aria-label={`${c.title}${done ? ' (dominado)' : ''}${isGoal ? ' (objetivo atual)' : ''}`}
            className="group cursor-pointer outline-none"
            onClick={() => onPick(c.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onPick(c.id);
              }
            }}
          >
            <circle cx={x} cy={y} r={16} fill="transparent" />
            {isGoal && (
              <circle cx={x} cy={y} r={11} className="fill-none stroke-accent" strokeWidth={1.5} />
            )}
            <circle
              cx={x}
              cy={y}
              r={5}
              strokeWidth={1.5}
              className={`${
                done
                  ? 'fill-ok stroke-ok'
                  : isGoal
                    ? 'fill-accent stroke-accent'
                    : 'fill-bg stroke-fg-muted group-hover:stroke-fg'
              } transition-[r] duration-200 group-hover:[r:7] group-focus:[r:7]`}
            />
            <text
              x={x}
              y={y - 14}
              textAnchor="middle"
              className="fill-fg font-mono text-[12px] opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100"
            >
              {c.title}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

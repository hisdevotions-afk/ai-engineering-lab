import { scaleLinear } from 'd3-scale';
import { GROUP_COLORS, GROUP_SHAPES, shapePath } from './palette';

export interface ScatterPoint {
  id: string;
  x: number;
  y: number;
  group: number;
  label: string;
  /** neighbor = destacado como vizinho; dim = esmaecido; selected = escolhido pelo aluno */
  state?: 'normal' | 'neighbor' | 'dim' | 'selected';
  rank?: number;
}
export interface ScatterMarker {
  id: string;
  x: number;
  y: number;
  kind: 'query' | 'centroid';
  label: string;
}

const W = 640;
const H = 400;
const PAD = 28;

export function Scatter({
  points,
  markers = [],
  links = [],
  ariaLabel,
  onSelect,
}: {
  points: ScatterPoint[];
  markers?: ScatterMarker[];
  /** linhas da consulta até cada vizinho (ids de points) */
  links?: { from: string; to: string }[];
  ariaLabel: string;
  onSelect?: (id: string) => void;
}) {
  const all = [...points, ...markers];
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const sx = scaleLinear()
    .domain([Math.min(...xs), Math.max(...xs)])
    .range([PAD, W - PAD]);
  const sy = scaleLinear()
    .domain([Math.min(...ys), Math.max(...ys)])
    .range([H - PAD, PAD]);
  const pos = new Map<string, [number, number]>([...all].map((p) => [p.id, [sx(p.x), sy(p.y)]]));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={ariaLabel}
      className="h-auto w-full rounded-md border border-border bg-surface-2"
    >
      <title>{ariaLabel}</title>
      {links.map((l) => {
        const a = pos.get(l.from);
        const b = pos.get(l.to);
        return a && b ? (
          <line
            key={l.from + l.to}
            x1={a[0]}
            y1={a[1]}
            x2={b[0]}
            y2={b[1]}
            stroke="var(--color-fg-muted)"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
        ) : null;
      })}
      {points.map((p) => {
        const [x, y] = pos.get(p.id)!;
        const color = GROUP_COLORS[p.group % GROUP_COLORS.length]!;
        const shape = GROUP_SHAPES[p.group % GROUP_SHAPES.length]!;
        const emphasized = p.state === 'neighbor' || p.state === 'selected';
        return (
          <g
            key={p.id}
            transform={`translate(${x} ${y})`}
            opacity={p.state === 'dim' ? 0.25 : 1}
            onClick={onSelect ? () => onSelect(p.id) : undefined}
            className={onSelect ? 'cursor-pointer' : undefined}
          >
            <title>{p.label}</title>
            <path
              d={shapePath(shape, emphasized ? 7 : 5)}
              fill={color}
              stroke={emphasized ? 'var(--color-fg)' : 'var(--color-surface)'}
              strokeWidth={emphasized ? 2.2 : 1}
            />
            {p.rank !== undefined && (
              <text
                x={9}
                y={-8}
                fontSize={12}
                fontWeight={700}
                fill="var(--color-fg)"
                stroke="var(--color-surface-2)"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {p.rank}
              </text>
            )}
          </g>
        );
      })}
      {markers.map((m) => {
        const [x, y] = pos.get(m.id)!;
        return (
          <g key={m.id} transform={`translate(${x} ${y})`}>
            <title>{m.label}</title>
            {m.kind === 'query' ? (
              <path
                d="M0 -11 L3.2 -3.6 L11 -3.4 L4.9 1.5 L7 9 L0 4.6 L-7 9 L-4.9 1.5 L-11 -3.4 L-3.2 -3.6 Z"
                fill="var(--color-accent)"
                stroke="var(--color-fg)"
                strokeWidth={1.5}
              />
            ) : (
              <path
                d="M-6 -6 L6 6 M6 -6 L-6 6"
                stroke="var(--color-fg)"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function GroupLegend({ groups }: { groups: string[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legenda">
      {groups.map((g, i) => (
        <li key={g} className="flex items-center gap-1">
          <svg width="14" height="14" viewBox="-8 -8 16 16" aria-hidden="true">
            <path
              d={shapePath(GROUP_SHAPES[i % GROUP_SHAPES.length]!, 5)}
              fill={GROUP_COLORS[i % GROUP_COLORS.length]}
            />
          </svg>
          {g}
        </li>
      ))}
    </ul>
  );
}

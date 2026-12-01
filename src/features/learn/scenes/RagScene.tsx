import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { hashEmbed } from '@/labs/core/hashing';
import { KB_DOCS } from '@/labs/core/kb';
import { pca2d } from '@/labs/core/pca';
import { DEFAULT_RAG, runRag } from '@/labs/core/rag';
import { useTimeline } from './useTimeline';

const QUESTION = 'A partir de quanto o frete é grátis?';
const K = 2;
const BARS = 24;
const W = 300;
const H = 190;
const PAD = 14;

const STAGES: [string, number][] = [
  ['A pergunta do usuário chega.', 1500],
  [
    'O mesmo modelo usado na indexação transforma a pergunta num vetor: aqui são 256 números, e você vê os 24 com mais sinal.',
    2600,
  ],
  [
    'Os chunks dos documentos já estão no espaço desde a indexação. A pergunta cai perto dos que falam do mesmo assunto.',
    2600,
  ],
  [
    `A busca pega os ${K} chunks mais próximos da pergunta (top-k = ${K}). O resto fica de fora.`,
    2600,
  ],
  ['Os trechos entram no prompt, numerados, junto com a instrução de usar só eles.', 2800],
  ['O modelo responde a partir desses trechos e cita de onde tirou a resposta.', 0],
];
const DURATIONS = STAGES.map(([, d]) => d);
const ease = 'ease-[cubic-bezier(0.16,1,0.3,1)]';

/** Roda o RAG de verdade sobre a base de exemplo e projeta os vetores em 2D para desenhar a cena. */
function useRagData() {
  return useMemo(() => {
    const t = runRag(KB_DOCS, QUESTION, { ...DEFAULT_RAG, retriever: 'vector', topK: K });
    const vecs = t.chunks.map((c) => hashEmbed(c.text));
    const q = hashEmbed(QUESTION);
    const pca = pca2d(vecs);
    const raw = [...pca.points, pca.project(q)];
    const xs = raw.map((p) => p[0]);
    const ys = raw.map((p) => p[1]);
    const sx = (v: number) =>
      PAD + ((v - Math.min(...xs)) / (Math.max(...xs) - Math.min(...xs) || 1)) * (W - 2 * PAD);
    const sy = (v: number) =>
      PAD + ((v - Math.min(...ys)) / (Math.max(...ys) - Math.min(...ys) || 1)) * (H - 2 * PAD);
    const pts = t.chunks.map((c, i) => ({
      id: c.id,
      x: sx(pca.points[i]![0]),
      y: sy(pca.points[i]![1]),
    }));
    const [qx, qy] = pca.project(q);
    // o embedding didático é esparso: mostrar as posições com mais sinal, na ordem original
    const dims = q
      .map((v, i) => ({ v, i }))
      .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
      .slice(0, BARS)
      .sort((a, b) => a.i - b.i);
    const peak = Math.max(...dims.map((x) => Math.abs(x.v))) || 1;
    const contexts = t.finalIds.map((id) => t.chunks.find((c) => c.id === id)!);
    const cited = contexts.findIndex((c) => c.text.includes(t.answer.slice(0, 20))) + 1 || 1;
    return {
      pts,
      query: { x: sx(qx), y: sy(qy) },
      bars: dims.map((x) => x.v / peak),
      raw: dims.map((x) => x.v),
      rank: new Map(t.finalIds.map((id, i) => [id, i + 1])),
      contexts,
      answer: t.answer,
      cited,
    };
  }, []);
}

const on = (cond: boolean) => (cond ? 'opacity-100' : 'opacity-0');

/** Cena animada do pipeline de consulta de um RAG. Decorativa só em parte: a legenda conta tudo. */
export function RagScene() {
  const d = useRagData();
  const { stage, last, playing, toggle, next, prev } = useTimeline(DURATIONS);
  const snippet = (s: string) => (s.length > 90 ? `${s.slice(0, 88)}…` : s);

  return (
    <figure className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="grid gap-5 p-4 md:grid-cols-[minmax(0,190px)_minmax(0,1fr)_minmax(0,240px)] md:p-5">
        {/* 1. pergunta → vetor */}
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium text-fg-muted">Pergunta</p>
          <p className="rounded-md bg-surface-2 px-3 py-2 text-sm">{QUESTION}</p>
          <div className={`transition-opacity duration-500 ${on(stage >= 1)}`}>
            <p className="mb-1.5 text-xs font-medium text-fg-muted">Embedding da pergunta</p>
            <svg viewBox={`0 0 ${BARS * 7} 40`} className="h-10 w-full" aria-hidden>
              <line x1="0" x2={BARS * 7} y1="20" y2="20" className="stroke-border" />
              {d.bars.map((v, i) => (
                <rect
                  key={i}
                  x={i * 7 + 1}
                  y={v >= 0 ? 20 - Math.abs(v) * 18 : 20}
                  width="5"
                  height={Math.max(1, Math.abs(v) * 18)}
                  rx="1"
                  className={`fill-accent transition-transform duration-500 ${ease}`}
                  style={{
                    transformBox: 'fill-box',
                    transformOrigin: v >= 0 ? 'bottom' : 'top',
                    transform: `scaleY(${stage >= 1 ? 1 : 0})`,
                    transitionDelay: `${stage === 1 ? i * 30 : 0}ms`,
                  }}
                />
              ))}
            </svg>
            <p className="font-mono text-[11px] text-fg-muted tabular">
              [
              {d.raw
                .slice(0, 3)
                .map((v) => v.toFixed(2))
                .join(', ')}
              , …]
            </p>
          </div>
        </div>

        {/* 2. espaço vetorial */}
        <div className="min-w-0">
          <p className="mb-1.5 text-xs font-medium text-fg-muted">Espaço dos chunks (2D)</p>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-md bg-surface-2" aria-hidden>
            {d.pts.map((p) => {
              const r = d.rank.get(p.id);
              return r && stage >= 3 ? (
                <line
                  key={`l${p.id}`}
                  x1={d.query.x}
                  y1={d.query.y}
                  x2={p.x}
                  y2={p.y}
                  pathLength={1}
                  className="stroke-accent"
                  strokeWidth="1.5"
                  strokeDasharray="1"
                  style={{
                    strokeDashoffset: 0,
                    animation: 'scene-draw 0.7s cubic-bezier(0.16,1,0.3,1) both',
                  }}
                />
              ) : null;
            })}
            {d.pts.map((p, i) => {
              const r = d.rank.get(p.id);
              const hit = !!r && stage >= 3;
              return (
                <g
                  key={p.id}
                  className={`transition-opacity duration-500 ${stage >= 2 ? (stage >= 3 && !r ? 'opacity-30' : 'opacity-100') : 'opacity-0'}`}
                  style={{ transitionDelay: `${stage === 2 ? i * 12 : 0}ms` }}
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hit ? 6 : 3.5}
                    className={`transition-all duration-500 ${hit ? 'fill-accent' : 'fill-fg-muted'}`}
                  />
                  {hit && (
                    <text
                      x={p.x + (p.x >= d.query.x ? 10 : -10)}
                      y={p.y + (p.y >= d.query.y ? 14 : -8)}
                      textAnchor={p.x >= d.query.x ? 'start' : 'end'}
                      className="fill-accent-text font-mono text-[10px] font-semibold"
                    >
                      [{r}]
                    </text>
                  )}
                </g>
              );
            })}
            <g
              className={`transition-[opacity,transform] duration-700 ${ease} ${on(stage >= 2)}`}
              style={{
                transformBox: 'fill-box',
                transformOrigin: 'center',
                transform: `scale(${stage >= 2 ? 1 : 2.4})`,
              }}
            >
              <circle
                cx={d.query.x}
                cy={d.query.y}
                r="9"
                className="fill-none stroke-fg"
                strokeWidth="1.5"
              />
              <circle cx={d.query.x} cy={d.query.y} r="3" className="fill-fg" />
            </g>
          </svg>
          <p className="mt-1.5 flex gap-4 text-[11px] text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-fg-muted" />
              chunk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border-[1.5px] border-fg" />
              pergunta
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-accent" />
              top-{K}
            </span>
          </p>
        </div>

        {/* 3. prompt → resposta */}
        <div className="flex min-w-0 flex-col gap-3">
          <div
            className={`rounded-md border border-border bg-bg p-3 font-mono text-[11px] leading-relaxed transition-opacity duration-500 ${on(stage >= 4)}`}
          >
            <p className="text-fg-muted">
              Responda usando SOMENTE o contexto abaixo. Se não souber, diga que não encontrou.
            </p>
            {d.contexts.map((c, i) => (
              <p
                key={c.id}
                className={`mt-1.5 transition-[opacity,transform] duration-500 ${ease} ${stage >= 4 ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0'}`}
                style={{ transitionDelay: `${stage === 4 ? 250 + i * 220 : 0}ms` }}
              >
                <span className="font-semibold text-accent-text">[{i + 1}]</span> {snippet(c.text)}
              </p>
            ))}
            <p className="mt-1.5 text-fg-muted">Pergunta: {QUESTION}</p>
          </div>
          <div className={`transition-opacity duration-300 ${on(stage >= 5)}`}>
            <p className="mb-1 text-xs font-medium text-fg-muted">Resposta</p>
            <p
              className="text-sm transition-[clip-path] duration-[1400ms] ease-linear"
              style={{ clipPath: stage >= 5 ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)' }}
            >
              {d.answer}{' '}
              <span className="font-mono text-xs font-semibold text-accent-text">[{d.cited}]</span>
            </p>
          </div>
        </div>
      </div>

      <figcaption className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={prev}
            disabled={stage === 0}
            className={ctl}
            aria-label="Etapa anterior"
          >
            <ChevronLeft size={16} strokeWidth={1.75} aria-hidden />
          </button>
          <button
            type="button"
            onClick={toggle}
            className={ctl}
            aria-label={playing ? 'Pausar' : stage >= last ? 'Ver de novo' : 'Tocar'}
          >
            {playing ? (
              <Pause size={16} strokeWidth={1.75} aria-hidden />
            ) : stage >= last ? (
              <RotateCcw size={16} strokeWidth={1.75} aria-hidden />
            ) : (
              <Play size={16} strokeWidth={1.75} aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={next}
            disabled={stage >= last}
            className={ctl}
            aria-label="Próxima etapa"
          >
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <span className="font-mono text-xs text-fg-muted tabular">
          {stage + 1}/{last + 1}
        </span>
        <p aria-live="polite" className="min-w-0 flex-1 basis-64 text-sm">
          {STAGES[stage]![0]}
        </p>
      </figcaption>
    </figure>
  );
}

const ctl =
  'grid size-8 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent';

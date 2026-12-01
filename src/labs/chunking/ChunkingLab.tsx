import { useMemo, useState } from 'react';
import { Badge, Callout, Segmented, Select, Slider } from '@/ui';
import { LabShell } from '@/ui/LabShell';
import type { ChunkStrategy } from '../core/chunkers';
import { evalChunking, hitRate, segments } from '../core/chunklab';
import { CHUNKING_TEXT, CHUNK_QUESTIONS } from '../core/kb';
import { approxTokens } from '../core/text';
import { GROUP_COLORS } from '../shared/palette';
import { useEmitState } from '../shared/useLabState';
import type { LabProps } from '../types';
import type { ChunkingInitial, ChunkingState } from './state';

const STRATEGY_NAMES: Record<ChunkStrategy, string> = {
  fixed: 'Tamanho fixo',
  sentence: 'Por sentença',
  recursive: 'Recursivo',
};
const mix = (i: number, pct = 28) =>
  `color-mix(in srgb, ${GROUP_COLORS[i % GROUP_COLORS.length]} ${pct}%, transparent)`;

export function ChunkingLab({ task, onStateChange }: LabProps) {
  const init = (task?.initialState ?? {}) as ChunkingInitial;
  const [strategy, setStrategy] = useState<ChunkStrategy>(init.strategy ?? 'fixed');
  const [size, setSize] = useState(init.size ?? 120);
  const [overlap, setOverlap] = useState(init.overlap ?? 0);
  const [questionId, setQuestionId] = useState(init.questionId ?? CHUNK_QUESTIONS[0]!.id);
  const q = CHUNK_QUESTIONS.find((x) => x.id === questionId) ?? CHUNK_QUESTIONS[0]!;
  const ov = Math.min(overlap, Math.max(0, size - 20));

  const ev = useMemo(() => evalChunking(strategy, size, ov, q), [strategy, size, ov, q]);
  const segs = useMemo(() => segments(CHUNKING_TEXT, ev.chunks), [ev.chunks]);
  const compare = useMemo(
    () =>
      (['fixed', 'sentence', 'recursive'] as const).map((s) => ({ s, ...hitRate(s, size, ov) })),
    [size, ov],
  );

  useEmitState<ChunkingState>(
    {
      strategy,
      size,
      overlap: ov,
      chunks: ev.chunks.length,
      retrievedChunkContains: ev.contains,
      questionId,
      hits: compare.find((c) => c.s === strategy)!.hits,
    },
    onStateChange,
  );

  return (
    <LabShell
      taskInstruction={task?.instruction}
      intro={
        <>
          Antes de indexar, o texto é cortado em <strong>chunks</strong>. Se o corte parte a frase
          que responde à pergunta, a busca traz só metade da resposta. Mude a estratégia, o tamanho
          e o overlap e veja os trechos coloridos mudarem, junto com o efeito na recuperação.
        </>
      }
      controls={
        <>
          <Segmented
            label="Estratégia"
            value={strategy}
            onChange={setStrategy}
            options={[
              { value: 'fixed', label: 'Fixo', hint: 'Corta a cada N caracteres' },
              { value: 'sentence', label: 'Sentença', hint: 'Agrupa sentenças inteiras' },
              {
                value: 'recursive',
                label: 'Recursivo',
                hint: 'Parágrafos primeiro, depois linhas, sentenças e palavras',
              },
            ]}
          />
          <Slider
            label="Tamanho máximo"
            value={size}
            min={60}
            max={600}
            step={10}
            onChange={setSize}
            unit=" car."
            hint={`≈ ${approxTokens('x'.repeat(size))} tokens`}
          />
          <Slider
            label="Overlap"
            value={ov}
            min={0}
            max={120}
            step={5}
            onChange={setOverlap}
            unit=" car."
            hint="Repete o fim do chunk anterior no começo do próximo."
          />
          <Select
            label="Pergunta de teste"
            value={questionId}
            onChange={(e) => setQuestionId(e.target.value)}
          >
            {CHUNK_QUESTIONS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.question}
              </option>
            ))}
          </Select>
        </>
      }
      visual={
        <>
          <p className="mb-2 text-xs text-fg-muted">
            Cada cor é um chunk; <sup>[n]</sup> marca onde ele começa. Trechos sublinhados aparecem
            em dois chunks (overlap).
          </p>
          <div
            className="max-h-[420px] overflow-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-sm leading-relaxed whitespace-pre-wrap"
            role="region"
            tabIndex={0}
            aria-label={`Texto dividido em ${ev.chunks.length} chunks`}
          >
            {segs.map((sg, i) => {
              const start = ev.chunks.find((c) => c.start === sg.start);
              const first = sg.covers[0];
              const overlapped = sg.covers.length > 1;
              return (
                <span key={i}>
                  {start && (
                    <sup className="mr-0.5 rounded bg-fg px-1 text-[10px] font-bold text-bg">
                      {start.index + 1}
                    </sup>
                  )}
                  <span
                    style={{
                      background:
                        first === undefined
                          ? 'transparent'
                          : overlapped
                            ? `repeating-linear-gradient(45deg, ${mix(sg.covers[0]!, 38)} 0 6px, ${mix(sg.covers[1]!, 38)} 6px 12px)`
                            : mix(first),
                    }}
                    className={
                      overlapped
                        ? 'underline decoration-dotted decoration-2 underline-offset-2'
                        : undefined
                    }
                  >
                    {sg.text}
                  </span>
                </span>
              );
            })}
          </div>
        </>
      }
      reading={
        <>
          <p>
            <strong>{ev.chunks.length}</strong> chunks, em média <strong>{ev.avgTokens}</strong>{' '}
            tokens (aprox.). Para a pergunta <em>“{q.question}”</em>, o chunk mais bem colocado é:
          </p>
          <blockquote className="my-2 border-l-4 border-border bg-surface-2 p-2 font-mono text-xs whitespace-pre-wrap">
            {ev.top?.text.trim() ?? '(nada recuperado)'}
          </blockquote>
          <p>
            {ev.contains ? (
              <Badge state="ok">Contém a frase-chave inteira</Badge>
            ) : (
              <Badge state="danger">Não contém a frase-chave inteira</Badge>
            )}{' '}
            <span className="text-fg-muted">Frase-chave: “{q.mustContain}…”</span>
          </p>
          {!ev.contains && (
            <Callout kind="tip" title="Como consertar" className="mt-3">
              Aumente o tamanho, use overlap ou troque para sentença/recursivo para não partir a
              frase-chave.
            </Callout>
          )}
          <p className="mt-3 font-medium">
            Com este tamanho e overlap, quantas das 4 perguntas cada estratégia responde bem?
          </p>
          <table className="mt-1 w-full max-w-md text-left">
            <thead>
              <tr className="text-xs text-fg-muted">
                <th scope="col" className="py-1">
                  Estratégia
                </th>
                <th scope="col">Acertos</th>
              </tr>
            </thead>
            <tbody>
              {compare.map((c) => (
                <tr key={c.s} className={c.s === strategy ? 'font-semibold' : undefined}>
                  <th scope="row" className="py-1 font-normal">
                    {STRATEGY_NAMES[c.s]}
                  </th>
                  <td>
                    {'●'.repeat(c.hits)}
                    {'○'.repeat(c.total - c.hits)} {c.hits}/{c.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      }
    />
  );
}

import { useMemo, useState } from 'react';
import { Badge, Callout, Segmented, Slider } from '@/ui';
import { LabShell } from '@/ui/LabShell';
import { budget, type HistoryStrategy } from '../core/ctxbudget';
import { useEmitState } from '../shared/useLabState';
import type { LabProps } from '../types';
import type { ContextBudgetInitial, ContextBudgetState } from './state';

const fmt = (n: number) => n.toLocaleString('pt-BR');

export function ContextBudgetLab({ task, onStateChange }: LabProps) {
  const init = (task?.initialState ?? {}) as ContextBudgetInitial;
  const [window, setWindow] = useState(init.window ?? 8000);
  const [maxOut, setMaxOut] = useState(init.maxOut ?? 1500);
  const [turns, setTurns] = useState(init.turns ?? 20);
  const [docs, setDocs] = useState(init.docs ?? 3);
  const [strategy, setStrategy] = useState<HistoryStrategy>(init.strategy ?? 'full');
  const [pinned, setPinned] = useState(init.pinned ?? false);

  const r = useMemo(
    () => budget({ window, maxOut, turns, docs, strategy, pinned }),
    [window, maxOut, turns, docs, strategy, pinned],
  );

  useEmitState<ContextBudgetState>(
    {
      window,
      maxOut,
      turns,
      docs,
      strategy,
      pinned,
      total: r.total,
      fits: r.fits,
      constraintsKept: r.constraintsKept,
      costRatio: Math.round(r.costRatio * 1000) / 1000,
    },
    onStateChange,
  );

  const scale = Math.max(window, r.total);
  const parts = [
    { key: 'sys', label: 'Instruções', value: r.system, cls: 'bg-accent' },
    { key: 'hist', label: 'Histórico', value: r.history, cls: 'bg-warn' },
    { key: 'docs', label: 'Trechos', value: r.docs, cls: 'bg-ok' },
    { key: 'q', label: 'Pergunta', value: r.question, cls: 'bg-fg-muted' },
    { key: 'out', label: 'Saída reservada', value: maxOut, cls: 'bg-danger/60' },
  ];

  return (
    <LabShell
      taskInstruction={task?.instruction}
      intro={
        <>
          Tudo o que o modelo lê e escreve divide <strong>uma só janela</strong>: instruções,
          histórico, trechos recuperados, a pergunta e a saída reservada (<code>max_tokens</code>).
          Mexa nos controles e veja o orçamento estourar, caber e o custo acumulado mudar.
        </>
      }
      controls={
        <>
          <Slider
            label="Janela do modelo"
            value={window}
            min={4000}
            max={32000}
            step={1000}
            onChange={setWindow}
            unit=" tokens"
          />
          <Slider
            label="max_tokens (saída reservada)"
            value={maxOut}
            min={250}
            max={4000}
            step={250}
            onChange={setMaxOut}
            unit=" tokens"
          />
          <Slider
            label="Turnos da conversa"
            value={turns}
            min={1}
            max={40}
            onChange={setTurns}
            hint="Cada turno acrescenta cerca de 500 tokens ao histórico."
          />
          <Slider
            label="Trechos recuperados"
            value={docs}
            min={0}
            max={8}
            onChange={setDocs}
            hint="Cada trecho ocupa cerca de 700 tokens."
          />
          <Segmented
            label="Histórico enviado"
            value={strategy}
            onChange={setStrategy}
            options={[
              { value: 'full', label: 'Tudo', hint: 'Reenvia todos os turnos anteriores' },
              { value: 'window', label: 'Janela', hint: 'Só os 4 turnos mais recentes' },
              { value: 'summary', label: 'Resumo', hint: '4 recentes + resumo (~10%) do resto' },
            ]}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="size-4"
            />
            Fixar as restrições do usuário no prompt (≈150 tokens)
          </label>
        </>
      }
      visual={
        <div>
          <div
            className="flex h-10 w-full overflow-hidden rounded-md border border-border bg-surface-2"
            role="img"
            aria-label={`Janela de ${fmt(window)} tokens; uso total ${fmt(r.total)}`}
          >
            {parts.map((p) => (
              <div
                key={p.key}
                className={p.cls}
                style={{ width: `${(p.value / scale) * 100}%` }}
                title={`${p.label}: ${fmt(p.value)}`}
              />
            ))}
          </div>
          <div className="relative mt-1 h-4 text-xs text-fg-muted">
            <span
              className="absolute -translate-x-full border-r-2 border-fg pr-1"
              style={{ left: `${(window / scale) * 100}%` }}
            >
              limite {fmt(window)}
            </span>
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {parts.map((p) => (
              <li key={p.key} className="flex items-center gap-2">
                <span className={`inline-block size-3 rounded-sm ${p.cls}`} aria-hidden />
                {p.label}: <span className="font-mono">{fmt(p.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      }
      reading={
        <>
          <p>
            Entrada <strong>{fmt(r.input)}</strong> + saída reservada <strong>{fmt(maxOut)}</strong>{' '}
            = <strong>{fmt(r.total)}</strong> de {fmt(window)}.{' '}
            {r.fits ? (
              <Badge state="ok">Cabe</Badge>
            ) : (
              <Badge state="danger">Estoura em {fmt(r.overflow)} tokens</Badge>
            )}{' '}
            {r.constraintsKept ? (
              <Badge state="ok">Restrições preservadas</Badge>
            ) : (
              <Badge state="danger">Restrições do usuário perdidas</Badge>
            )}
          </p>
          <p className="mt-2">
            Somando a entrada cobrada nos {turns} turnos: <strong>{fmt(r.cumulativeInput)}</strong>{' '}
            tokens; só o histórico reenviado pesa {Math.round(r.costRatio * 100)}% do que custaria
            reenviar tudo. Prefixo estável (cacheável): {Math.round(r.prefixShare * 100)}% do
            prompt.
          </p>
          {!r.constraintsKept && (
            <Callout kind="tip" title="Cuidado com o que o corte leva" className="mt-3">
              Cortar ou resumir o histórico apaga também as exigências que o usuário fez no começo.
              Fixe as restrições fora do trecho que será cortado.
            </Callout>
          )}
        </>
      }
    />
  );
}

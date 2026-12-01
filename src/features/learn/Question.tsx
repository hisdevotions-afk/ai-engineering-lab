import { useId, useMemo, useState } from 'react';
import type { DiagnosticItem } from '@/engine/types';
import { btn, btnGhost } from './parts';
import { CONFIDENCE_LABELS, shuffled } from './util';

export interface Submission {
  /** Texto da alternativa escolhida ou da resposta livre. */
  answer: string;
  optionId?: string;
  confidence: number;
  justification?: string;
  /** O aluno declarou que não sabe: é lacuna, não erro (sem chute, sem penalidade de confiança). */
  dontKnow?: boolean;
}

export function Question({
  item,
  withConfidence,
  onSubmit,
  busy,
  submitLabel = 'Responder',
}: {
  item: DiagnosticItem;
  withConfidence: boolean;
  onSubmit: (s: Submission) => void;
  busy?: boolean;
  submitLabel?: string;
}) {
  const uid = useId();
  const [optionId, setOptionId] = useState<string>();
  const [text, setText] = useState('');
  const [confidence, setConfidence] = useState<number>();
  const [justification, setJustification] = useState('');
  const options = useMemo(
    () => (item.kind === 'choice' ? shuffled(item.options, item.id) : []),
    [item],
  );

  const answered = item.kind === 'choice' ? optionId !== undefined : text.trim().length > 0;
  const ready = answered && (!withConfidence || confidence !== undefined);

  const submit = () => {
    if (!ready || busy) return;
    const opt = options.find((o) => o.id === optionId);
    onSubmit({
      answer: item.kind === 'choice' ? (opt?.text ?? '') : text.trim(),
      optionId,
      confidence: confidence ?? 3,
      justification: justification.trim() || undefined,
    });
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <p className="text-lg font-medium">{item.prompt}</p>
      {item.kind === 'choice' ? (
        <fieldset className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          <legend className="sr-only">Alternativas</legend>
          {options.map((o) => (
            <label
              key={o.id}
              className="flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-2 has-[:checked]:bg-accent-soft"
            >
              <input
                type="radio"
                name={`${uid}-opt`}
                className="mt-1"
                checked={optionId === o.id}
                onChange={() => setOptionId(o.id)}
              />
              <span>{o.text}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <div>
          <label htmlFor={`${uid}-free`} className="sr-only">
            Sua resposta
          </label>
          <textarea
            id={`${uid}-free`}
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Explique com suas palavras…"
            className="w-full rounded-md border border-border bg-surface p-2 text-fg"
          />
        </div>
      )}
      {withConfidence && (
        <fieldset>
          <legend className="font-medium">Quanta certeza você tem?</legend>
          <div className="mt-2 grid grid-cols-5 gap-1 rounded-lg bg-surface-2 p-1">
            {CONFIDENCE_LABELS.map((label, i) => (
              <label
                key={label}
                className="relative flex cursor-pointer flex-col items-center rounded-md px-1 py-1.5 text-center text-sm text-fg-muted transition-colors hover:text-fg has-[:checked]:bg-surface has-[:checked]:font-medium has-[:checked]:text-fg has-[:checked]:shadow-card has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
              >
                <input
                  type="radio"
                  name={`${uid}-conf`}
                  checked={confidence === i + 1}
                  onChange={() => setConfidence(i + 1)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                <span>
                  {i + 1} · <span className="text-xs sm:text-sm">{label}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {withConfidence && item.kind === 'choice' && (
        <div>
          <label htmlFor={`${uid}-just`} className="font-medium">
            Por que você escolheu essa?{' '}
            <span className="font-normal text-fg-muted">(opcional)</span>
          </label>
          <textarea
            id={`${uid}-just`}
            rows={2}
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-surface p-2 text-fg"
          />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={btn} disabled={!ready} aria-disabled={busy || undefined}>
          {busy ? 'Avaliando…' : submitLabel}
        </button>
        <button
          type="button"
          className={btnGhost}
          disabled={busy}
          onClick={() => onSubmit({ answer: '', confidence: 1, dontKnow: true })}
        >
          Não sei
        </button>
      </div>
    </form>
  );
}

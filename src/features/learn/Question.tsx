import { useId, useMemo, useState } from 'react';
import { Check, ChevronRight, X } from 'lucide-react';
import { CONFIDENCE_STOPS, DEFAULT_CONFIDENCE } from '@/engine/mastery';
import type { DiagnosticItem } from '@/engine/types';
import { btn, btnGhost } from './parts';
import { CONFIDENCE_LABELS, shuffled } from './util';

export interface Submission {
  /** Texto da alternativa escolhida ou da resposta livre. */
  answer: string;
  optionId?: string;
  /** 0–100: a chance que o aluno dá para a própria resposta estar certa. */
  confidence: number;
  /** Concepção errada da alternativa escolhida, se ela tiver uma. */
  misconception?: string;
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
  kind = 'Pergunta',
}: {
  item: DiagnosticItem;
  withConfidence: boolean;
  onSubmit: (s: Submission) => void;
  busy?: boolean;
  submitLabel?: string;
  kind?: QuestionKind;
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
  // ponytail: certeza é opcional (padrão 50, cara ou coroa); exigir travava o botão sem aviso
  const ready = answered;

  const submit = () => {
    if (!ready || busy) return;
    const opt = options.find((o) => o.id === optionId);
    onSubmit({
      answer: item.kind === 'choice' ? (opt?.text ?? '') : text.trim(),
      optionId,
      misconception: opt?.misconception,
      confidence: confidence ?? DEFAULT_CONFIDENCE,
      justification: justification.trim() || undefined,
    });
  };

  return (
    <form
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <CardHead kind={kind} />
      <p className="text-[17px] leading-snug font-medium">{item.prompt}</p>
      {item.kind === 'choice' ? (
        <fieldset className="space-y-2">
          <legend className="sr-only">Alternativas</legend>
          {options.map((o, i) => (
            <label
              key={o.id}
              className={`${row} cursor-pointer hover:border-border-strong hover:bg-surface-2 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent`}
            >
              <input
                type="radio"
                name={`${uid}-opt`}
                className="absolute inset-0 cursor-pointer opacity-0"
                checked={optionId === o.id}
                onChange={() => setOptionId(o.id)}
              />
              <Letter i={i} />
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
            className="w-full rounded-md border border-border bg-surface p-3 text-fg placeholder:text-fg-muted"
          />
        </div>
      )}
      {withConfidence && (
        <fieldset>
          <legend className="sr-only">Qual a chance de você ter acertado?</legend>
          <div className="flex items-center gap-3">
            <span className="shrink-0 font-mono text-[11px] tracking-wider text-fg-muted uppercase">
              Certeza <span className="normal-case tracking-normal">(opcional)</span>
            </span>
            <div className="grid flex-1 grid-cols-6 gap-1">
              {CONFIDENCE_LABELS.map((label, i) => (
                <label
                  key={label}
                  className="group relative flex h-7 cursor-pointer items-center"
                  title={label}
                >
                  <input
                    type="radio"
                    name={`${uid}-conf`}
                    checked={confidence === CONFIDENCE_STOPS[i]}
                    onChange={() => setConfidence(CONFIDENCE_STOPS[i])}
                    className="peer absolute inset-0 cursor-pointer opacity-0"
                  />
                  <span className="sr-only">
                    {CONFIDENCE_STOPS[i]}% · {label}
                  </span>
                  <span
                    aria-hidden
                    className={`h-1.5 w-full rounded-full transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent ${
                      confidence !== undefined && CONFIDENCE_STOPS[i]! <= confidence
                        ? 'bg-warn'
                        : 'bg-border-strong group-hover:bg-fg-muted'
                    }`}
                  />
                </label>
              ))}
            </div>
            <span
              className="w-44 shrink-0 text-right text-sm text-fg-muted tabular"
              aria-live="polite"
            >
              {confidence !== undefined
                ? `${confidence}% · ${CONFIDENCE_LABELS[CONFIDENCE_STOPS.indexOf(confidence as never)]}`
                : 'sem marcar'}
            </span>
          </div>
        </fieldset>
      )}
      {withConfidence && item.kind === 'choice' && (
        <details className="group">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 border-l-2 border-border-strong pl-3 font-mono text-[11px] tracking-wider text-fg-muted uppercase hover:text-fg">
            Seu raciocínio <span className="normal-case tracking-normal">(opcional)</span>
            <ChevronRight
              aria-hidden
              size={14}
              strokeWidth={1.75}
              className="transition-transform duration-150 group-open:rotate-90"
            />
          </summary>
          <label htmlFor={`${uid}-just`} className="sr-only">
            Por que você escolheu essa?
          </label>
          <textarea
            id={`${uid}-just`}
            rows={2}
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            placeholder="Por que essa? O que te deixou em dúvida?"
            className="mt-2 w-full rounded-md border border-border bg-surface p-3 text-sm text-fg placeholder:text-fg-muted"
          />
        </details>
      )}
      <div className="flex flex-wrap gap-3 pt-1">
        <button type="submit" className={btn} disabled={!ready} aria-disabled={busy || undefined}>
          {busy ? 'Avaliando…' : submitLabel}
        </button>
        <button
          type="button"
          className={btnGhost}
          disabled={busy}
          onClick={() => onSubmit({ answer: '', confidence: 0, dontKnow: true })}
        >
          Não sei
        </button>
      </div>
    </form>
  );
}

export type QuestionKind = 'Pergunta' | 'Verificação' | 'Problema';

const card = 'space-y-4 rounded-lg border border-border bg-surface p-4 shadow-card md:p-5';
const row =
  'relative flex items-start gap-3 rounded-md border border-border px-3.5 py-2.5 transition-colors';

function Letter({ i }: { i: number }) {
  return (
    <span aria-hidden className="mt-0.5 w-3 shrink-0 font-mono text-[11px] text-fg-muted">
      {String.fromCharCode(65 + i)}
    </span>
  );
}

function CardHead({ kind, result }: { kind: QuestionKind; result?: 'ok' | 'erro' }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-[11px] tracking-wider text-fg-muted uppercase">{kind}</span>
      {result && (
        <span
          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider uppercase ${
            result === 'ok' ? 'bg-ok-bg text-ok' : 'bg-danger-bg text-danger'
          }`}
        >
          {result === 'ok' ? 'Correta' : 'Incorreta'}
        </span>
      )}
    </div>
  );
}

/** A mesma pergunta depois de respondida: marca a certa e a escolhida, como uma prova corrigida. */
export function AnsweredChoice({
  item,
  chosenText,
  kind = 'Pergunta',
  children,
}: {
  item: Extract<DiagnosticItem, { kind: 'choice' }>;
  chosenText?: string;
  kind?: QuestionKind;
  children?: React.ReactNode;
}) {
  const options = shuffled(item.options, item.id);
  const chosen = options.find((o) => o.text === chosenText);
  const ok = chosen?.id === item.correct;
  return (
    <div className={card}>
      <CardHead kind={kind} result={chosen ? (ok ? 'ok' : 'erro') : undefined} />
      <p className="text-[17px] leading-snug font-medium">{item.prompt}</p>
      <ul className="space-y-2" aria-label="Alternativas corrigidas">
        {options.map((o, i) => {
          const right = o.id === item.correct;
          const wrongPick = o.id === chosen?.id && !right;
          return (
            <li
              key={o.id}
              className={`${row} ${wrongPick ? 'border-danger/40 bg-danger-bg' : right ? 'border-ok/40' : 'text-fg-muted'}`}
            >
              <Letter i={i} />
              {right && (
                <Check
                  aria-label="alternativa correta"
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-ok"
                />
              )}
              {wrongPick && (
                <X
                  aria-label="sua escolha, incorreta"
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-danger"
                />
              )}
              <span className={right || wrongPick ? 'text-fg' : ''}>{o.text}</span>
            </li>
          );
        })}
      </ul>
      {children}
    </div>
  );
}

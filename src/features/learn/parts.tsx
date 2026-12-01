import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Evaluation } from '@/engine/types';

export const btn =
  'inline-flex items-center justify-center rounded-md bg-accent px-4 py-2 font-medium text-accent-fg hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50';
export const btnGhost =
  'inline-flex items-center justify-center rounded-md border border-border bg-surface px-4 py-2 font-medium text-fg hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-lg border border-border bg-surface p-5 text-fg shadow-card ${className}`}
    >
      {children}
    </section>
  );
}

export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'ok' | 'warn';
  title?: string;
  children: ReactNode;
}) {
  const c = {
    info: 'border-concept bg-concept-bg text-fg',
    ok: 'border-ok bg-ok-bg text-fg',
    warn: 'border-warn bg-warn-bg text-fg',
  }[tone];
  return (
    <div role="status" className={`rounded-md border p-3 text-sm ${c}`}>
      {title && <p className="font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

export function Feedback({ e }: { e: Evaluation }) {
  const ok = e.score >= 0.6 && !e.misconception;
  const ref = useRef<HTMLDivElement>(null);
  // o botão "Verificar" some ao responder: leva o foco do teclado para o feedback
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div ref={ref} tabIndex={-1} className="rounded-md outline-none focus-visible:outline-2">
      <Callout tone={ok ? 'ok' : 'warn'} title={ok ? 'Muito bem!' : 'Quase lá'}>
        <p>{e.feedback}</p>
        {e.source === 'llm' && <p className="mt-1 text-xs text-fg-muted">Avaliado pelo seu LLM.</p>}
        {e.judgeFailed && (
          <p className="mt-1 text-xs text-fg-muted">
            Seu LLM não respondeu em formato válido; usei a avaliação por palavras-chave.
          </p>
        )}
        {e.approximate && (
          <p className="mt-1 text-xs text-fg-muted">
            Avaliação aproximada por palavras-chave: uma resposta certa com outras palavras pode não
            ser reconhecida. Configure um LLM em Configurações para uma avaliação mais fiel.
          </p>
        )}
      </Callout>
    </div>
  );
}

/** Markdown mínimo: parágrafos, listas, **negrito**, `código`. Sem HTML bruto. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`'))
      return (
        <code key={i} className="rounded bg-surface-2 px-1">
          {part.slice(1, -1)}
        </code>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export function Md({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines.every((l) => /^- /.test(l)))
          return (
            <ul key={i} className="list-disc space-y-1 pl-6">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.slice(2))}</li>
              ))}
            </ul>
          );
        if (lines.every((l) => /^\d+\. /.test(l)))
          return (
            <ol key={i} className="list-decimal space-y-1 pl-6">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\d+\. /, ''))}</li>
              ))}
            </ol>
          );
        // bloco misto: lista após parágrafo
        if (lines.some((l) => /^- /.test(l))) {
          const head = lines.filter((l) => !/^- /.test(l)).join(' ');
          return (
            <div key={i}>
              {head && <p>{inline(head)}</p>}
              <ul className="list-disc space-y-1 pl-6">
                {lines
                  .filter((l) => /^- /.test(l))
                  .map((l, j) => (
                    <li key={j}>{inline(l.slice(2))}</li>
                  ))}
              </ul>
            </div>
          );
        }
        return <p key={i}>{inline(lines.join(' '))}</p>;
      })}
    </div>
  );
}

export function NeedGoal() {
  return (
    <Card>
      <h1 className="text-xl font-bold">Escolha um objetivo primeiro</h1>
      <p className="mt-2">Para medir o que você já sabe, preciso saber aonde você quer chegar.</p>
      <Link to="/" className={`${btn} mt-4`}>
        Escolher objetivo
      </Link>
    </Card>
  );
}

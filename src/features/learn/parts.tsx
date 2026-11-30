import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Evaluation } from '@/engine/types';

export const btn =
  'inline-flex items-center justify-center rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400';
export const btnGhost =
  'inline-flex items-center justify-center rounded-md border border-slate-400 bg-white px-4 py-2 font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-slate-300 bg-white p-5 shadow-sm ${className}`}>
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
    info: 'border-sky-300 bg-sky-50',
    ok: 'border-emerald-400 bg-emerald-50',
    warn: 'border-amber-400 bg-amber-50',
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
  return (
    <Callout tone={ok ? 'ok' : 'warn'} title={ok ? 'Muito bem!' : 'Quase lá'}>
      <p>{e.feedback}</p>
      {e.source === 'llm' && <p className="mt-1 text-xs text-slate-600">Avaliado pelo seu LLM.</p>}
    </Callout>
  );
}

/** Markdown mínimo: parágrafos, listas, **negrito**, `código`. Sem HTML bruto. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`'))
      return (
        <code key={i} className="rounded bg-slate-100 px-1">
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

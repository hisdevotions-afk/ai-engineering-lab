import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CodeBlock } from '@/ui/CodeBlock';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { Concept, Evaluation } from '@/engine/types';

const btnBase =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 text-[15px] font-medium transition-[background-color,border-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50';
export const btn = `${btnBase} bg-accent text-accent-fg shadow-card hover:bg-accent-hover`;
export const btnGhost = `${btnBase} border border-border bg-surface text-fg hover:border-border-strong hover:bg-surface-2`;

/** Singular/plural em PT-BR: plural(1, 'conceito avaliado', 'conceitos avaliados'). */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`border-t border-border pt-6 text-fg ${className}`}>{children}</section>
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
    info: ['border border-border bg-surface-2', 'text-fg-muted', Info],
    ok: ['bg-ok-bg', 'text-ok', CircleCheck],
    warn: ['bg-warn-bg', 'text-warn', TriangleAlert],
  } as const;
  const [bg, ink, Icon] = c[tone];
  return (
    <div role="status" className={`flex gap-3 rounded-md p-3.5 text-sm text-fg ${bg}`}>
      <Icon aria-hidden size={18} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${ink}`} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function Feedback({ e, showCriteria = false }: { e: Evaluation; showCriteria?: boolean }) {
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
        {showCriteria && e.missed.length > 0 && (
          <ul aria-label="Pontos a desenvolver" className="mt-2 list-disc space-y-1 pl-5">
            {e.missed.map((criterion) => (
              <li key={criterion}>{criterion}</li>
            ))}
          </ul>
        )}
        {e.source === 'llm' && <p className="mt-1 text-xs text-fg-muted">Avaliado pelo seu LLM.</p>}
        {e.source === 'self' && (
          <p className="mt-1 text-xs text-fg-muted">
            Aceita pela sua conferência com os critérios.
          </p>
        )}
        {e.judgeFailed && (
          <p className="mt-1 text-xs text-fg-muted">
            Seu modelo respondeu num formato inválido, então usei a avaliação por palavras-chave.
          </p>
        )}
        {e.approximate && (
          <p className="mt-1 text-xs text-fg-muted">
            Esta avaliação procura palavras-chave e pode recusar uma resposta certa escrita de outro
            jeito. Com um modelo de IA configurado em Configurações, a correção fica mais justa.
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

/** Markdown mínimo + blocos de código cercados (```lang ... ```), que podem ter linhas em branco. */
export function Md({ text }: { text: string }) {
  const parts = text.trim().split(/```(\w*)\n([\s\S]*?)```/g);
  const out: ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i]!.trim()) out.push(<MdText key={i} text={parts[i]!} />);
    if (i + 2 < parts.length)
      out.push(
        <CodeBlock
          key={`c${i}`}
          code={parts[i + 2]!.replace(/\n$/, '')}
          language={parts[i + 1] || 'text'}
        />,
      );
  }
  return <div className="space-y-3 leading-relaxed">{out}</div>;
}

function MdText({ text }: { text: string }) {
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
      <h1 className="text-xl font-semibold tracking-tight">Escolha um objetivo primeiro</h1>
      <p className="mt-2">Para medir o que você já sabe, preciso saber aonde você quer chegar.</p>
      <Link to="/" className={`${btn} mt-4`}>
        Escolher objetivo
      </Link>
    </Card>
  );
}

/** Selo e ressalvas de um conceito gerado por IA (modo aberto). Não renderiza nada para o núcleo. */
export function OriginNotice({ concept }: { concept: Concept }) {
  const o = concept.origin;
  if (!o) return null;
  const notes = o.audit.notes;
  const flagged = o.audit.status !== 'clean';
  return (
    <Callout tone={flagged ? 'warn' : 'info'} title="Gerado por IA · não revisado por humanos">
      <p>
        Este conteúdo foi escrito por {o.model || 'um modelo'} a partir do tema “{o.topic}”.{' '}
        {o.audit.status === 'clean' && 'A revisão automática não apontou problemas.'}
        {o.audit.status === 'flagged' &&
          'A revisão automática apontou ressalvas; confira com outra fonte.'}
        {o.audit.status === 'skipped' && 'A revisão automática não rodou; confira com outra fonte.'}
      </p>
      {(notes.length > 0 || o.uncertain.length > 0) && (
        <details className="mt-2">
          <summary className="cursor-pointer underline">Ver ressalvas e incertezas</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {notes.map((n, i) => (
              <li key={`n${i}`}>
                <span className="font-medium">
                  {n.severity === 'error' ? 'Erro provável' : 'Atenção'}
                </span>
                {' · '}
                {n.where}: {n.text}
              </li>
            ))}
            {o.uncertain.map((u, i) => (
              <li key={`u${i}`}>
                <span className="font-medium">O modelo não tinha certeza</span>
                {' · '}
                {u}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Callout>
  );
}

/**
 * O "seguir" depois de uma correção: recebe o foco, rola para a vista e Enter em qualquer ponto
 * da tela avança. Sem isso o aluno ficava preso na explicação, com o botão abaixo da dobra.
 */
export function NextButton({
  onClick,
  children,
  className = btn,
}: {
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const go = useRef(onClick);
  useEffect(() => {
    go.current = onClick;
  });
  useEffect(() => {
    const el = ref.current!;
    el.focus({ preventScroll: true });
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      // num botão, link ou campo o Enter já tem dono; repetir aqui avançaria duas vezes
      if (e.key !== 'Enter' || e.repeat || t.closest('button, a, input, textarea, select')) return;
      e.preventDefault();
      go.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <button ref={ref} type="button" className={`${className} answer-panel`} onClick={onClick}>
      {children}
    </button>
  );
}

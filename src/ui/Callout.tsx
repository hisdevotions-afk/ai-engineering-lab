import type { ReactNode } from 'react';
import { cn } from './cn';

export type CalloutKind = 'concept' | 'tip' | 'warning';
const styles: Record<CalloutKind, { box: string; label: string; icon: string }> = {
  concept: { box: 'bg-concept-bg border-concept text-fg', label: 'Conceito', icon: '◆' },
  tip: { box: 'bg-ok-bg border-ok text-fg', label: 'Dica', icon: '✦' },
  warning: { box: 'bg-warn-bg border-warn text-fg', label: 'Atenção', icon: '▲' },
};

/** Destaque didático. O ícone e o rótulo em texto garantem que a cor não é o único sinal. */
export function Callout({
  kind = 'concept',
  title,
  children,
  className,
}: {
  kind?: CalloutKind;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const s = styles[kind];
  return (
    <aside role="note" className={cn('rounded-md border-l-4 p-4 text-sm', s.box, className)}>
      <p className="mb-1 flex items-center gap-2 font-semibold">
        <span aria-hidden="true">{s.icon}</span>
        {title ?? s.label}
      </p>
      <div className="leading-relaxed">{children}</div>
    </aside>
  );
}

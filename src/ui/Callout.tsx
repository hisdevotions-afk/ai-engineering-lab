import type { ReactNode } from 'react';
import { Lightbulb, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react';
import { cn } from './cn';

export type CalloutKind = 'concept' | 'tip' | 'warning';
const styles: Record<CalloutKind, { box: string; ink: string; label: string; Icon: LucideIcon }> = {
  concept: {
    box: 'border border-border bg-surface-2',
    ink: 'text-fg-muted',
    label: 'Conceito',
    Icon: Lightbulb,
  },
  tip: { box: 'bg-ok-bg', ink: 'text-ok', label: 'Dica', Icon: Sparkles },
  warning: { box: 'bg-warn-bg', ink: 'text-warn', label: 'Atenção', Icon: TriangleAlert },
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
    <aside role="note" className={cn('rounded-md p-4 text-sm text-fg', s.box, className)}>
      <p className="mb-1 flex items-center gap-2 font-semibold">
        <s.Icon aria-hidden size={16} strokeWidth={1.75} className={s.ink} />
        {title ?? s.label}
      </p>
      <div className="leading-relaxed">{children}</div>
    </aside>
  );
}

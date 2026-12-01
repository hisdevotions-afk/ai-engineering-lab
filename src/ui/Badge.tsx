import type { ReactNode } from 'react';
import { Check, Dot, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { cn } from './cn';

export type BadgeState = 'neutral' | 'ok' | 'warn' | 'danger' | 'info';
const styles: Record<BadgeState, { cls: string; Icon: LucideIcon }> = {
  neutral: { cls: 'bg-surface-2 text-fg-muted', Icon: Dot },
  ok: { cls: 'bg-ok-bg text-ok', Icon: Check },
  warn: { cls: 'bg-warn-bg text-warn', Icon: TriangleAlert },
  danger: { cls: 'bg-danger-bg text-danger', Icon: X },
  info: { cls: 'bg-surface-2 text-fg-muted', Icon: Info },
};

/** Selo de estado com ícone: não depende só da cor. */
export function Badge({
  state = 'neutral',
  children,
  className,
}: {
  state?: BadgeState;
  children: ReactNode;
  className?: string;
}) {
  const s = styles[state];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        s.cls,
        className,
      )}
    >
      <s.Icon aria-hidden size={12} strokeWidth={1.75} />
      {children}
    </span>
  );
}

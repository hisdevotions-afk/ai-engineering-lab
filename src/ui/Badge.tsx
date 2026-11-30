import type { ReactNode } from 'react';
import { cn } from './cn';

export type BadgeState = 'neutral' | 'ok' | 'warn' | 'danger' | 'info';
const styles: Record<BadgeState, { cls: string; icon: string }> = {
  neutral: { cls: 'bg-surface-2 text-fg-muted border-border', icon: '•' },
  ok: { cls: 'bg-ok-bg text-ok border-ok', icon: '✓' },
  warn: { cls: 'bg-warn-bg text-warn border-warn', icon: '!' },
  danger: { cls: 'bg-danger-bg text-danger border-danger', icon: '✕' },
  info: { cls: 'bg-concept-bg text-concept border-concept', icon: 'i' },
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
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
        s.cls,
        className,
      )}
    >
      <span aria-hidden="true">{s.icon}</span>
      {children}
    </span>
  );
}

import type { ReactNode } from 'react';

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-surface-2 p-8 text-center">
      <svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="text-fg-muted"
      >
        <rect
          x="6"
          y="10"
          width="28"
          height="20"
          rx="4"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <circle cx="14" cy="20" r="2" fill="currentColor" />
        <circle cx="20" cy="20" r="2" fill="currentColor" />
        <circle cx="26" cy="20" r="2" fill="currentColor" />
      </svg>
      <p className="font-semibold">{title}</p>
      {children && <p className="max-w-md text-sm text-fg-muted">{children}</p>}
      {action}
    </div>
  );
}

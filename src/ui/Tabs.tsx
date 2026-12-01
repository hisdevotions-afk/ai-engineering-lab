import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from './cn';

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

/** Abas acessíveis: setas, Home e End navegam; Tab entra no painel. */
export function Tabs({
  items,
  label,
  defaultId,
  onChange,
}: {
  items: TabItem[];
  label: string;
  defaultId?: string;
  /** avisa qual aba ficou ativa (o pai pode mostrar controles só dela) */
  onChange?: (id: string) => void;
}) {
  const uid = useId();
  const [active, setActiveState] = useState(defaultId ?? items[0]?.id);
  const setActive = (id: string) => {
    setActiveState(id);
    onChange?.(id);
  };
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const move = (e: KeyboardEvent, i: number) => {
    const n = items.length;
    const next =
      e.key === 'ArrowRight'
        ? (i + 1) % n
        : e.key === 'ArrowLeft'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    const it = items[next]!;
    setActive(it.id);
    refs.current[it.id]?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label={label} className="flex gap-1 border-b border-border">
        {items.map((it, i) => (
          <button
            key={it.id}
            ref={(el) => {
              refs.current[it.id] = el;
            }}
            role="tab"
            id={`${uid}-t-${it.id}`}
            aria-selected={active === it.id}
            aria-controls={`${uid}-p-${it.id}`}
            tabIndex={active === it.id ? 0 : -1}
            onClick={() => setActive(it.id)}
            onKeyDown={(e) => move(e, i)}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              active === it.id
                ? 'border-accent text-accent-text'
                : 'border-transparent text-fg-muted hover:text-fg',
            )}
          >
            {it.label}
          </button>
        ))}
      </div>
      {items.map((it) => (
        <div
          key={it.id}
          role="tabpanel"
          id={`${uid}-p-${it.id}`}
          aria-labelledby={`${uid}-t-${it.id}`}
          hidden={active !== it.id}
          className="pt-4"
        >
          {active === it.id && it.content}
        </div>
      ))}
    </div>
  );
}

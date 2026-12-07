import { Palette } from 'lucide-react';
import { THEMES, useTheme } from './theme';

export function ThemeToggle() {
  const { theme, cycle } = useTheme();
  const i = THEMES.findIndex((t) => t.id === theme);
  const next = THEMES[(i + 1) % THEMES.length]!.label;
  const title = `Tema: ${THEMES[i]!.label}. Trocar para ${next}`;
  return (
    <button
      type="button"
      onClick={cycle}
      title={title}
      className="grid size-9 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <Palette aria-hidden size={18} strokeWidth={1.75} />
      <span className="sr-only">{title}</span>
    </button>
  );
}

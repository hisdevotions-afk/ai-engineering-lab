import { Moon, Sun } from 'lucide-react';
import { useTheme } from './theme';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggle}
      title={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
      className="grid size-9 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <Icon aria-hidden size={18} strokeWidth={1.75} />
      <span className="sr-only">{theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}</span>
    </button>
  );
}

import { Moon, Sun } from 'lucide-react';
import { useTheme } from './theme';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggle}
      className="flex items-center gap-3 rounded-md px-3 py-2 text-[15px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <Icon aria-hidden size={18} strokeWidth={1.75} />
      {theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
    </button>
  );
}

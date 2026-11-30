import { Button } from './Button';
import { useTheme } from './theme';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      aria-pressed={theme === 'dark'}
      aria-label="Alternar modo escuro"
    >
      <span aria-hidden="true">{theme === 'dark' ? '☾' : '☀'}</span>
      {theme === 'dark' ? 'Escuro' : 'Claro'}
    </Button>
  );
}

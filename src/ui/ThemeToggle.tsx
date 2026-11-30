import { Button } from './Button';
import { useTheme } from './theme';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <Button variant="ghost" size="sm" onClick={toggle} aria-pressed={theme === 'dark'}>
      <span aria-hidden="true">{theme === 'dark' ? '☾' : '☀'}</span>
      Modo escuro
    </Button>
  );
}

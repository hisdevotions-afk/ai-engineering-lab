import { create } from 'zustand';

export const THEMES = [
  // prévia: fundo, texto e acento (espelham tokens.css)
  { id: 'light', label: 'Claro', dark: false, swatch: ['#f8f7f4', '#17171a', '#4f3fd0'] },
  { id: 'dark', label: 'Escuro', dark: true, swatch: ['#0b0b0d', '#ededf0', '#6a58ec'] },
  { id: 'papel', label: 'Papel', dark: false, swatch: ['#f7f3ea', '#2a251c', '#a0430a'] },
  { id: 'grafite', label: 'Grafite', dark: true, swatch: ['#141414', '#f0f0f0', '#e6e6e6'] },
] as const;
export type Theme = (typeof THEMES)[number]['id'];
const KEY = 'ael-theme';
const isTheme = (x: unknown): x is Theme => THEMES.some((t) => t.id === x);

export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (isTheme(saved)) return saved;
  } catch {
    /* sem localStorage */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle('dark', THEMES.find((t) => t.id === theme)!.dark);
  root.dataset.theme = theme;
}

const store = create<{ theme: Theme }>(() => ({ theme: getInitialTheme() }));

function setTheme(theme: Theme) {
  store.setState({ theme });
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* sem localStorage */
  }
}

/** Tema ativo, compartilhado entre a barra lateral e Configurações; a primeira visita segue o sistema. */
export function useTheme(): { theme: Theme; setTheme: (t: Theme) => void; cycle: () => void } {
  const theme = store((s) => s.theme);
  const cycle = () => {
    const i = THEMES.findIndex((t) => t.id === theme);
    setTheme(THEMES[(i + 1) % THEMES.length]!.id);
  };
  return { theme, setTheme, cycle };
}

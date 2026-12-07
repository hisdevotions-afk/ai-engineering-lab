import { create } from 'zustand';

export const THEMES = [
  // prévia: fundo, superfície, texto e acento (espelham tokens.css)
  {
    id: 'light',
    label: 'Claro',
    dark: false,
    swatch: ['#f8f7f4', '#fffffe', '#17171a', '#4f3fd0'],
  },
  { id: 'dark', label: 'Escuro', dark: true, swatch: ['#0b0b0d', '#141417', '#ededf0', '#6a58ec'] },
  {
    id: 'papel',
    label: 'Papel',
    dark: false,
    swatch: ['#f7f3ea', '#fcfaf5', '#2a251c', '#a0430a'],
  },
  {
    id: 'grafite',
    label: 'Grafite',
    dark: true,
    swatch: ['#141414', '#1c1c1c', '#f0f0f0', '#e6e6e6'],
  },
] as const;
export type Theme = (typeof THEMES)[number]['id'];
/** O que o aluno escolheu: um tema ou seguir o sistema. */
export type ThemeChoice = Theme | 'system';
const KEY = 'ael-theme';
const isChoice = (x: unknown): x is ThemeChoice => x === 'system' || THEMES.some((t) => t.id === x);
const systemDark = () => !!globalThis.window?.matchMedia?.('(prefers-color-scheme: dark)').matches;

export const resolveTheme = (choice: ThemeChoice): Theme =>
  choice === 'system' ? (systemDark() ? 'dark' : 'light') : choice;

export function getInitialTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY);
    if (isChoice(saved)) return saved;
  } catch {
    /* sem localStorage */
  }
  return 'system';
}

export function applyTheme(choice: ThemeChoice): void {
  const theme = resolveTheme(choice);
  const root = document.documentElement;
  root.classList.toggle('dark', THEMES.find((t) => t.id === theme)!.dark);
  root.dataset.theme = theme;
}

const store = create<{ choice: ThemeChoice }>(() => ({ choice: getInitialTheme() }));

// "Sistema" acompanha a troca de claro/escuro do sistema operacional sem recarregar.
globalThis.window
  ?.matchMedia?.('(prefers-color-scheme: dark)')
  .addEventListener?.('change', () => store.getState().choice === 'system' && applyTheme('system'));

function setChoice(choice: ThemeChoice) {
  store.setState({ choice });
  applyTheme(choice);
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* sem localStorage */
  }
}

/** Tema compartilhado entre a barra lateral e Configurações. */
export function useTheme(): {
  choice: ThemeChoice;
  theme: Theme;
  setTheme: (t: ThemeChoice) => void;
  cycle: () => void;
} {
  const choice = store((s) => s.choice);
  const theme = resolveTheme(choice);
  const cycle = () => {
    const i = THEMES.findIndex((t) => t.id === theme);
    setChoice(THEMES[(i + 1) % THEMES.length]!.id);
  };
  return { choice, theme, setTheme: setChoice, cycle };
}

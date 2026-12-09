import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startMirror } from '@/store/mirror';
import { App } from '@/app/App';
import { applyTheme, getInitialTheme } from '@/ui';
import '@fontsource-variable/inter';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/jetbrains-mono';
import './index.css';

applyTheme(getInitialTheme());
// pede ao navegador para não apagar o localStorage quando faltar espaço
void navigator.storage?.persist?.();
void startMirror();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

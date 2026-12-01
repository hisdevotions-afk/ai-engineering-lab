import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Dumbbell,
  GraduationCap,
  Home,
  Menu,
  Network,
  Plus,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';
import { curriculum } from '@/content';
import { PRESETS } from '@/llm/adapter';
import { useLearner } from '@/store/learner';
import { useSettings } from '@/store/settings';
import { ThemeToggle } from '@/ui';
import { ErrorBoundary } from './ErrorBoundary';

const links: [string, string, LucideIcon][] = [
  ['/', 'Início', Home],
  ['/aprender/plano', 'Ensinar', GraduationCap],
  ['/aprender/praticar', 'Praticar', Dumbbell],
  ['/meu-grafo', 'Meu grafo', Network],
];

const item = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-md px-3 py-2 text-[15px] transition-colors ${
    isActive ? 'bg-surface-3 font-medium text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
  }`;

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const goal = useLearner((s) => s.goal);
  const plan = useLearner((s) => s.plan);
  const llm = useSettings((s) => s.llm);
  const goalTitle = goal ? curriculum.byId.get(goal)?.title : undefined;
  const model =
    llm.provider === 'none' ? 'Rubrica local' : llm.model || PRESETS[llm.provider].label;
  return (
    <div className="flex h-full flex-col gap-1 p-3">
      <NavLink
        to="/"
        onClick={onNavigate}
        className="mb-3 flex items-center gap-2.5 rounded-md px-2 py-1.5 font-semibold tracking-tight"
      >
        <span
          aria-hidden
          className="grid size-7 place-items-center rounded-lg bg-fg text-[13px] font-bold text-bg"
        >
          AI
        </span>
        AI Engineering Lab
      </NavLink>
      <NavLink
        to="/"
        end
        onClick={onNavigate}
        className="mb-2 flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-2 text-[15px] font-medium shadow-card hover:bg-surface-2"
      >
        <Plus aria-hidden size={18} strokeWidth={1.75} />
        Novo objetivo
      </NavLink>
      <nav aria-label="Principal" className="flex flex-col gap-0.5">
        {links.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={item} onClick={onNavigate}>
            <Icon aria-hidden size={18} strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>

      {goalTitle && (
        <div className="mt-5">
          <p className="px-3 pb-1 text-xs font-medium text-fg-muted">Em andamento</p>
          <NavLink
            to={plan ? '/aprender/plano' : '/aprender/medir'}
            onClick={onNavigate}
            className="block truncate rounded-md px-3 py-2 text-sm text-fg hover:bg-surface-2"
          >
            {goalTitle}
          </NavLink>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-0.5 border-t border-border pt-3">
        <NavLink to="/config" className={item} onClick={onNavigate}>
          <Settings aria-hidden size={18} strokeWidth={1.75} />
          <span className="flex min-w-0 flex-col leading-tight">
            Configurações
            <span className="truncate text-xs text-fg-muted">Modelo: {model}</span>
          </span>
        </NavLink>
        <ThemeToggle />
      </div>
    </div>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-bg text-fg md:grid md:grid-cols-[264px_1fr]">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
      >
        Pular para o conteúdo
      </a>

      <aside className="sticky top-0 hidden h-screen border-r border-border bg-surface-2/60 md:block">
        <Sidebar />
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-bg/90 px-3 py-2 backdrop-blur md:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="menu-movel"
          className="grid size-10 place-items-center rounded-md hover:bg-surface-2"
        >
          <Menu aria-hidden size={20} strokeWidth={1.75} />
          <span className="sr-only">Abrir menu</span>
        </button>
        <span className="font-semibold tracking-tight">AI Engineering Lab</span>
      </header>
      {open && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        >
          <button
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <aside
            id="menu-movel"
            className="absolute inset-y-0 left-0 w-72 border-r border-border bg-surface shadow-pop"
          >
            <button
              autoFocus
              onClick={() => setOpen(false)}
              className="absolute top-3 right-3 grid size-9 place-items-center rounded-md hover:bg-surface-2"
            >
              <X aria-hidden size={18} strokeWidth={1.75} />
              <span className="sr-only">Fechar menu</span>
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      {pathname === '/' ? (
        // a tela inicial é um palco de largura total
        <main id="conteudo" className="min-w-0">
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      ) : (
        <main id="conteudo" className="min-w-0 px-4 py-6 md:px-10 md:py-10">
          <div className="mx-auto max-w-4xl">
            <ErrorBoundary key={pathname}>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      )}
    </div>
  );
}

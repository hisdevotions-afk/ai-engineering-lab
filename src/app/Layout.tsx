import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ThemeToggle } from '@/ui';
import { ErrorBoundary } from './ErrorBoundary';

const links = [
  ['/', 'Início'],
  ['/aprender/medir', 'Aprender'],
  ['/meu-grafo', 'Meu grafo'],
  ['/labs', 'Labs'],
  ['/config', 'Config'],
] as const;

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen bg-bg text-fg">
      <a href="#conteudo" className="sr-only focus:not-sr-only">
        Pular para o conteúdo
      </a>
      <header className="border-b border-border bg-surface">
        <nav
          aria-label="Principal"
          className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 p-4"
        >
          <span className="font-bold">AI Engineering Lab</span>
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                isActive
                  ? 'font-semibold text-accent underline'
                  : 'text-fg-muted hover:text-accent hover:underline'
              }
            >
              {label}
            </NavLink>
          ))}
          <span className="ml-auto">
            <ThemeToggle />
          </span>
        </nav>
      </header>
      <main id="conteudo" className="mx-auto max-w-5xl p-4">
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}

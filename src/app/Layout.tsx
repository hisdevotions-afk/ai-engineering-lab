import { NavLink, Outlet } from 'react-router-dom';

const links = [
  ['/', 'Início'],
  ['/aprender/medir', 'Aprender'],
  ['/meu-grafo', 'Meu grafo'],
  ['/labs', 'Labs'],
  ['/config', 'Config'],
] as const;

export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a href="#conteudo" className="sr-only focus:not-sr-only">
        Pular para o conteúdo
      </a>
      <header className="border-b border-slate-200 bg-white">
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
                isActive ? 'font-semibold underline' : 'text-slate-700 hover:underline'
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="conteudo" className="mx-auto max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  );
}

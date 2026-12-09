import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Dumbbell,
  GraduationCap,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useCurriculum } from '@/content/registry';
import { useLearner } from '@/store/learner';
import { effectiveEngine, engineLabel } from '@/llm/engine';
import { useSettings } from '@/store/settings';
import { backupOverdue, downloadBackup, snoozeBackupNudge } from '@/store/backup';
import { acceptMirror, mirrorReady, restoreMirror, type MirrorStatus } from '@/store/mirror';
import { ThemeToggle } from '@/ui';
import { ErrorBoundary } from './ErrorBoundary';

const links: [string, string, LucideIcon][] = [
  ['/aprender/plano', 'Ensinar', GraduationCap],
  ['/aprender/praticar', 'Praticar', Dumbbell],
  ['/meu-grafo', 'Meu grafo', Network],
];

const item =
  (collapsed: boolean) =>
  ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-md py-2 text-[15px] transition-colors ${
      collapsed ? 'justify-center px-0' : 'px-3'
    } ${isActive ? 'bg-surface-3 font-medium text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'}`;

function Sidebar({
  onNavigate,
  collapsed = false,
  onToggle,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const curriculum = useCurriculum();
  const goal = useLearner((s) => s.goal);
  const plan = useLearner((s) => s.plan);
  const llm = useSettings((s) => s.llm);
  const stored = useSettings((s) => s.engine);
  const cliModels = useSettings((s) => s.cliModels);
  const goalTitle = goal ? curriculum.byId.get(goal)?.title : undefined;
  const model = engineLabel(effectiveEngine(stored, llm), llm, cliModels);
  const cls = item(collapsed);
  const label = (text: string) => (collapsed ? <span className="sr-only">{text}</span> : text);
  return (
    <div className="flex h-full flex-col gap-1 p-3">
      <div className={`mb-2 flex items-center ${collapsed ? 'justify-center' : 'justify-between'}`}>
        {!collapsed && (
          <NavLink
            to="/"
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 font-semibold tracking-tight"
          >
            <img src="/icon.png" alt="" aria-hidden className="size-7 rounded-lg" />
            AI Engineering Lab
          </NavLink>
        )}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            title={collapsed ? 'Abrir barra lateral' : 'Fechar barra lateral'}
            className="grid size-8 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden size={18} strokeWidth={1.75} />
            ) : (
              <PanelLeftClose aria-hidden size={18} strokeWidth={1.75} />
            )}
            <span className="sr-only">
              {collapsed ? 'Abrir barra lateral' : 'Fechar barra lateral'}
            </span>
          </button>
        )}
      </div>

      <NavLink
        to="/"
        end
        onClick={onNavigate}
        title={collapsed ? 'Novo objetivo' : undefined}
        className={({ isActive }) =>
          `mb-1 flex items-center gap-3 rounded-md py-2 text-[15px] font-medium text-fg transition-colors ${
            isActive ? 'bg-surface-3' : 'hover:bg-surface-2'
          } ${collapsed ? 'justify-center' : 'px-3'}`
        }
      >
        <span
          aria-hidden
          className="grid size-[22px] shrink-0 place-items-center rounded-full bg-accent text-accent-fg"
        >
          <Plus size={14} strokeWidth={2.25} />
        </span>
        {label('Novo objetivo')}
      </NavLink>

      <nav aria-label="Principal" className="flex flex-col gap-0.5">
        {links.map(([to, text, Icon]) => (
          <NavLink
            key={to}
            to={to}
            className={cls}
            onClick={onNavigate}
            title={collapsed ? text : undefined}
          >
            <Icon aria-hidden size={18} strokeWidth={1.75} />
            {label(text)}
          </NavLink>
        ))}
      </nav>

      {goalTitle && !collapsed && (
        <div className="mt-5">
          <p className="px-3 pb-1 text-xs font-medium text-fg-muted">Recentes</p>
          <NavLink
            to={plan ? '/aprender/plano' : '/aprender/medir'}
            onClick={onNavigate}
            className="block truncate rounded-md px-3 py-2 text-sm text-fg hover:bg-surface-2"
          >
            {goalTitle}
          </NavLink>
        </div>
      )}

      <div
        className={`mt-auto flex items-center gap-1 border-t border-border pt-3 ${
          collapsed ? 'flex-col' : ''
        }`}
      >
        <NavLink
          to="/config"
          onClick={onNavigate}
          title={collapsed ? 'Configurações' : undefined}
          className={`${cls({ isActive: false })} min-w-0 flex-1`}
        >
          <Settings aria-hidden size={18} strokeWidth={1.75} className="shrink-0" />
          {collapsed ? (
            <span className="sr-only">Configurações</span>
          ) : (
            <span className="flex min-w-0 flex-col leading-tight">
              Configurações
              <span className="truncate text-xs text-fg-muted">Modelo: {model}</span>
            </span>
          )}
        </NavLink>
        <ThemeToggle />
      </div>
    </div>
  );
}

const nudgeCls =
  'mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface-2 p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between';
const nudgeMain =
  'rounded-md bg-accent px-3 py-1.5 font-medium text-accent-fg hover:bg-accent-hover';
const nudgeAlt = 'rounded-md px-3 py-1.5 text-fg-muted hover:bg-surface-3 hover:text-fg';

/** Oferece a cópia do servidor local a um navegador vazio; sem servidor, lembra de baixar uma cópia. */
function BackupNudge() {
  const [status, setStatus] = useState<MirrorStatus>();
  useEffect(() => {
    let live = true;
    void mirrorReady.then((s) => live && setStatus(s));
    return () => void (live = false);
  }, []);
  const [hidden, setHidden] = useState(false);
  if (!status || hidden) return null;
  const done = (fn: () => void) => () => {
    fn();
    setHidden(true);
  };
  if (status.on && status.offer) {
    const offer = status.offer;
    return (
      <div className={nudgeCls}>
        <p>
          Encontrei uma cópia do seu progresso salva neste computador em{' '}
          {new Date(offer.exportedAt).toLocaleString('pt-BR')}.
        </p>
        <div className="flex shrink-0 gap-2">
          <button className={nudgeMain} onClick={() => restoreMirror(offer)}>
            Restaurar
          </button>
          <button className={nudgeAlt} onClick={done(acceptMirror)}>
            Começar do zero
          </button>
        </div>
      </div>
    );
  }
  if (status.on || !backupOverdue()) return null;
  return (
    <div className={nudgeCls}>
      <p>
        Seu progresso fica só neste navegador. Limpar os dados do site ou trocar de computador apaga
        tudo: guarde uma cópia.
      </p>
      <div className="flex shrink-0 gap-2">
        <button className={nudgeMain} onClick={done(downloadBackup)}>
          Baixar cópia
        </button>
        <button className={nudgeAlt} onClick={done(snoozeBackupNudge)}>
          Agora não
        </button>
      </div>
    </div>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('ael-sidebar') === '1');
  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem('ael-sidebar', c ? '0' : '1');
      return !c;
    });
  return (
    <div
      className={`min-h-screen bg-bg text-fg md:grid ${
        collapsed ? 'md:grid-cols-[60px_1fr]' : 'md:grid-cols-[264px_1fr]'
      }`}
    >
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
      >
        Pular para o conteúdo
      </a>

      <aside className="sticky top-0 hidden h-screen border-r border-border bg-surface-2/50 md:block">
        <Sidebar collapsed={collapsed} onToggle={toggle} />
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

      <main id="conteudo" className="min-w-0 px-4 py-6 md:px-10 md:py-10">
        <div className="mx-auto max-w-4xl">
          <BackupNudge />
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}

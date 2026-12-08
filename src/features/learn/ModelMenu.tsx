// Seletor do motor de IA no composer: abre um menu de verdade (antes era só um link para /config).
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown } from 'lucide-react';
import { listModels } from '@/llm/adapter';
import { currentModel, LISTS_MODELS, modelChoices } from '@/llm/models';
import { useEngine } from '@/llm/useEngine';

export function ModelMenu() {
  const { engine, label, options, select, llm, cliModels, setModel } = useEngine();
  const [listed, setListed] = useState<string[]>([]);
  const [custom, setCustom] = useState<string>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [room, setRoom] = useState<number>();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const items = () => [
    ...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []),
  ];
  const close = (refocus = true) => {
    setOpen(false);
    setError(undefined);
    if (refocus) trigger.current?.focus();
  };

  // ao abrir, o foco vai para a opção ativa (ou a primeira)
  useEffect(() => {
    if (!open) return;
    // no desktop o menu abre para cima: limita a altura ao espaço acima do botão, senão o topo
    // sai da tela quando a lista de modelos aparece. ponytail: medido ao abrir, não no resize.
    const top = trigger.current?.getBoundingClientRect().top;
    setRoom(
      top !== undefined && matchMedia('(min-width: 640px)').matches
        ? Math.min(innerHeight * 0.7, top - 16)
        : undefined,
    );
    const list = items();
    (list.find((el) => el.getAttribute('aria-checked') === 'true') ?? list[0])?.focus();
  }, [open]);

  // Ollama, LM Studio e afins informam os modelos instalados
  useEffect(() => {
    if (!open || engine !== 'api' || !LISTS_MODELS.includes(llm.provider)) return;
    let live = true;
    void listModels(llm).then((m) => live && setListed(m));
    return () => void (live = false);
  }, [open, engine, llm]);

  // clique fora fecha sem roubar o foco do que o aluno clicou
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const choose = async (opt: (typeof options)[number]) => {
    if (opt.disabledReason) return setError(opt.disabledReason);
    if (opt.id === engine) return close();
    setBusy(opt.id);
    setError(undefined);
    const r = await select(opt.id);
    setBusy(undefined);
    // com um motor de verdade o menu fica aberto: a seção de modelo acabou de aparecer
    if (r.ok) {
      if (opt.id === 'rubric') close();
    } else setError(r.message);
  };

  const models = modelChoices(engine, llm, cliModels, listed);
  const activeModel = currentModel(engine, llm, cliModels);

  const chooseModel = async (model: string) => {
    if (model.trim() === activeModel) {
      setCustom(undefined);
      return;
    }
    setBusy(`m:${model}`);
    setError(undefined);
    const r = await setModel(model);
    setBusy(undefined);
    if (r.ok) {
      setCustom(undefined);
      close();
    } else setError(r.message);
  };

  const onMenuKey = (e: KeyboardEvent) => {
    // dentro do campo de texto, Home/End/setas pertencem ao campo; só Esc e Tab saem
    if ((e.target as HTMLElement).tagName === 'INPUT' && e.key !== 'Escape' && e.key !== 'Tab')
      return;
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      list[(n + list.length) % list.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(list.length - 1);
    else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') close(false);
  };

  return (
    <div ref={root} className="ml-auto min-w-0 sm:relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`Modelo: ${label}. Trocar`}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="flex max-w-full min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-expanded:bg-surface-2 aria-expanded:text-fg"
      >
        <span className="truncate">{label}</span>
        <ChevronDown aria-hidden size={14} className="shrink-0" />
      </button>

      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label="Escolher o motor de IA"
          onKeyDown={onMenuKey}
          style={room ? { maxHeight: room } : undefined}
          className="fixed inset-x-4 bottom-4 z-20 max-h-[70dvh] overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-card sm:absolute sm:inset-x-auto sm:right-0 sm:bottom-full sm:mb-2 sm:w-[22rem]"
        >
          {options.map((o) => {
            const checked = o.id === engine;
            const descId = `${id}-${o.id}`;
            return (
              <button
                key={o.id}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                aria-disabled={o.disabledReason ? true : undefined}
                aria-describedby={descId}
                tabIndex={-1}
                onClick={() => choose(o)}
                className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                  o.disabledReason ? 'cursor-not-allowed opacity-60' : 'hover:bg-surface-2'
                }`}
              >
                <Check
                  aria-hidden
                  size={16}
                  className={`mt-0.5 shrink-0 ${checked ? 'text-accent-text' : 'invisible'}`}
                />
                <span className="min-w-0">
                  <span className="block text-[15px] text-fg">
                    {o.label}
                    {busy === o.id && <span className="ml-2 text-xs text-fg-muted">salvando…</span>}
                  </span>
                  <span id={descId} className="block text-xs text-fg-muted">
                    {o.disabledReason ?? o.hint}
                  </span>
                </span>
              </button>
            );
          })}
          {engine !== 'rubric' && (
            <>
              <div className="my-1 border-t border-border" role="separator" />
              <p className="px-3 pt-1 pb-0.5 text-xs font-medium text-fg-muted" role="presentation">
                Modelo
              </p>
              {models.map((m) => {
                const checked = m.id === activeModel;
                return (
                  <button
                    key={`m-${m.id}`}
                    type="button"
                    role="menuitemradio"
                    aria-checked={checked}
                    tabIndex={-1}
                    onClick={() => chooseModel(m.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                  >
                    <Check
                      aria-hidden
                      size={16}
                      className={`shrink-0 ${checked ? 'text-accent-text' : 'invisible'}`}
                    />
                    <span className="min-w-0 truncate text-[15px] text-fg">{m.label}</span>
                    {busy === `m:${m.id}` && (
                      <span className="text-xs text-fg-muted">salvando…</span>
                    )}
                  </button>
                );
              })}
              {custom === undefined ? (
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => {
                    setCustom('');
                    setTimeout(() =>
                      menu.current?.querySelector<HTMLInputElement>('input')?.focus(),
                    );
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-sm text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                >
                  <span aria-hidden className="size-4 shrink-0" />
                  Outro modelo…
                </button>
              ) : (
                <div className="flex items-center gap-2 px-3 py-1.5">
                  <label className="sr-only" htmlFor={`${id}-custom`}>
                    Nome do modelo
                  </label>
                  <input
                    id={`${id}-custom`}
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        // o menu vive dentro do <form> do composer: Enter aqui não pode enviá-lo
                        e.preventDefault();
                        void chooseModel(custom);
                      } else if (e.key === 'Escape') {
                        e.stopPropagation();
                        setCustom(undefined);
                      }
                    }}
                    placeholder="nome do modelo"
                    autoComplete="off"
                    className="min-w-0 flex-1 rounded-md border border-border bg-bg px-2 py-1 text-sm text-fg"
                  />
                  <button
                    type="button"
                    onClick={() => void chooseModel(custom)}
                    className="rounded-md px-2 py-1 text-sm text-accent-text hover:bg-surface-2"
                  >
                    Usar
                  </button>
                </div>
              )}
            </>
          )}
          <div className="my-1 border-t border-border" role="separator" />
          <Link
            to="/config"
            role="menuitem"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            Provedores, chaves e modelos…
          </Link>
          <p role="status" aria-live="polite" className="px-3 pt-1 text-xs text-warn empty:hidden">
            {error}
          </p>
        </div>
      )}
    </div>
  );
}

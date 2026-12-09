import { useId, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bot,
  Check,
  ChevronRight,
  CircleCheck,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Monitor,
  Palette,
  RefreshCw,
  ScrollText,
  SquareTerminal,
  Trash2,
  TriangleAlert,
  Upload,
  type LucideIcon,
} from 'lucide-react';
import { btn, btnGhost } from '@/features/learn/parts';
import { CLI_PROVIDERS, type CliProvider } from '@/open/providers';
import { saveServerConfig } from '@/open/client';
import { downloadBackup, restoreBackup } from '@/store/backup';
import { useSettings } from '@/store/settings';
import { THEMES, useTheme, type ThemeChoice } from '@/ui';
import { isConfigured, PRESETS, type Provider } from './adapter';
import { engineLabel, type Engine } from './engine';
import { useEngine, type EngineOption } from './useEngine';

const SECTIONS = [
  { id: 'modelo', label: 'Modelo de IA', Icon: Bot },
  { id: 'chaves', label: 'Chaves de API', Icon: KeyRound },
  { id: 'aparencia', label: 'Aparência', Icon: Palette },
  { id: 'dados', label: 'Dados', Icon: Database },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

const PROVIDER_HELP: Partial<Record<Provider, ReactNode>> = {
  ollama: (
    <>
      Instale o Ollama, baixe um modelo (<code>ollama pull llama3.1</code>) e libere este site
      iniciando com <code>OLLAMA_ORIGINS=&lt;endereço deste site&gt; ollama serve</code>. Sem isso o
      navegador bloqueia a chamada (CORS).
    </>
  ),
  lmstudio: 'No LM Studio, ligue o servidor local e habilite CORS nas configurações dele.',
  custom:
    'Qualquer servidor com /chat/completions no formato OpenAI serve: vLLM, llama.cpp, Groq, Together, Mistral, DeepSeek. Ele precisa aceitar chamadas do navegador (CORS).',
};
const LOCAL: Provider[] = ['ollama', 'lmstudio', 'custom'];
const CLOUD: Provider[] = ['openrouter', 'openai', 'anthropic'];

const ENGINE_META: Record<Engine, { Icon: LucideIcon; tag: string }> = {
  rubric: { Icon: ScrollText, tag: 'Offline' },
  api: { Icon: KeyRound, tag: 'Sua chave' },
  'claude-cli': { Icon: SquareTerminal, tag: 'Assinatura' },
  'codex-cli': { Icon: SquareTerminal, tag: 'Conta ChatGPT' },
};

const field =
  'block w-full rounded-md border border-border bg-surface px-3 py-2 text-[15px] text-fg placeholder:text-fg-muted hover:border-border-strong';
const label = 'block text-sm font-medium';
const hint = 'mt-1.5 text-xs leading-relaxed text-fg-muted';
type Msg = { ok: boolean; msg: string };

export function ConfigPage() {
  const [params, setParams] = useSearchParams();
  const current: SectionId = SECTIONS.some((s) => s.id === params.get('secao'))
    ? (params.get('secao') as SectionId)
    : 'modelo';
  const go = (id: SectionId) => setParams(id === 'modelo' ? {} : { secao: id }, { replace: true });

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
      <div className="mt-6 md:grid md:grid-cols-[176px_minmax(0,1fr)] md:gap-10">
        <nav aria-label="Seções das configurações" className="-mx-4 md:mx-0">
          <ul className="flex gap-1 overflow-x-auto px-4 pb-3 [scrollbar-width:none] md:sticky md:top-10 md:flex-col md:px-0 md:pb-0">
            {SECTIONS.map(({ id, label: text, Icon }) => (
              <li key={id} className="shrink-0">
                <Link
                  to={id === 'modelo' ? '?' : `?secao=${id}`}
                  replace
                  aria-current={current === id ? 'page' : undefined}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-[15px] transition-colors ${
                    current === id
                      ? 'bg-surface-3 font-medium text-fg'
                      : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                  }`}
                >
                  <Icon aria-hidden size={17} strokeWidth={1.75} />
                  {text}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 border-t border-border pt-6 md:border-t-0 md:pt-0">
          {current === 'modelo' && <ModelSection onKeys={() => go('chaves')} />}
          {current === 'chaves' && <KeysSection onModel={() => go('modelo')} />}
          {current === 'aparencia' && <AppearanceSection />}
          {current === 'dados' && <DataSection />}
        </div>
      </div>
    </div>
  );
}

function SectionHead({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="mb-5">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 max-w-[60ch] text-fg-muted">{children}</p>
    </header>
  );
}

function Notice({ msg }: { msg?: Msg }) {
  return (
    <p role="status" aria-live="polite" className="text-sm empty:hidden">
      {msg && (
        <span className={`inline-flex items-start gap-1.5 ${msg.ok ? 'text-ok' : 'text-warn'}`}>
          {msg.ok ? (
            <CircleCheck aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          ) : (
            <TriangleAlert aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          )}
          <span className="text-fg">{msg.msg}</span>
        </span>
      )}
    </p>
  );
}

/* ---------- Modelo de IA ---------- */

function ModelSection({ onKeys }: { onKeys: () => void }) {
  const { llm, cliModels, setCliModel } = useSettings();
  const { engine, options, select, status, refresh, completer } = useEngine();
  const name = (id: Engine) => engineLabel(id, llm, cliModels);
  const activeIssue = options.find((o) => o.id === engine)?.disabledReason;
  const [pending, setPending] = useState<Engine>();
  const [pick, setPick] = useState<Msg>();
  const [test, setTest] = useState<Msg>();
  const [testing, setTesting] = useState(false);

  const choose = async (id: Engine) => {
    setPick(undefined);
    setTest(undefined);
    setPending(id);
    const r = await select(id);
    setPending(undefined);
    setPick(r.ok ? { ok: true, msg: `Motor ativo: ${name(id)}.` } : { ok: false, msg: r.message });
  };

  const run = async () => {
    if (!completer || activeIssue) return;
    setTesting(true);
    setTest(undefined);
    try {
      const out = await completer('Responda apenas: ok');
      setTest({ ok: true, msg: `Conexão funcionou. Resposta: “${out.slice(0, 60)}”` });
    } catch (e) {
      setTest({ ok: false, msg: `Falhou: ${(e as Error).message}` });
    }
    setTesting(false);
  };

  const state = activeIssue
    ? { text: 'Indisponível', cls: 'bg-warn-bg text-warn', Icon: TriangleAlert }
    : engine === 'rubric'
      ? { text: 'Sem IA', cls: 'bg-surface-3 text-fg-muted', Icon: ScrollText }
      : { text: 'Ativo', cls: 'bg-ok-bg text-ok', Icon: Check };

  return (
    <section>
      <SectionHead title="Modelo de IA">
        Escolha quem corrige suas respostas abertas e gera trilhas de temas novos. Sem modelo, o app
        usa uma rubrica fixa e continua funcionando offline.
      </SectionHead>

      <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-fg-muted">Em uso agora</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[17px] font-semibold">
              {name(engine)}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${state.cls}`}
              >
                <state.Icon aria-hidden size={12} strokeWidth={2} />
                {state.text}
              </span>
            </p>
          </div>
          <button
            type="button"
            className={btnGhost}
            onClick={run}
            disabled={!completer || testing || !!activeIssue}
          >
            <RefreshCw
              aria-hidden
              size={16}
              strokeWidth={1.75}
              className={testing ? 'animate-spin motion-reduce:animate-none' : ''}
            />
            {testing ? 'Testando…' : 'Testar conexão'}
          </button>
        </div>
        <p className="mt-3 text-sm text-fg-muted">
          {activeIssue ??
            (engine === 'rubric'
              ? 'A rubrica não chama nenhum modelo, então não há conexão para testar.'
              : 'Se este motor falhar numa correção, a rubrica assume.')}
        </p>
        {(test ?? pick) && <div className="mt-3 border-t border-border pt-3" />}
        <Notice msg={test ?? pick} />
      </div>

      <fieldset className="mt-8">
        <legend className="text-[15px] font-semibold">Motor</legend>
        <ul className="mt-3 divide-y divide-border overflow-hidden rounded-lg border border-border">
          {options.map((o) => (
            <EngineRow
              key={o.id}
              option={o}
              checked={(pending ?? engine) === o.id}
              locked={pending !== undefined}
              onChoose={() => void choose(o.id)}
              onKeys={onKeys}
              model={
                o.id === 'claude-cli' || o.id === 'codex-cli' ? (
                  <CliModelField
                    id={o.id}
                    value={cliModels[o.id]}
                    onChange={(v) => setCliModel(o.id as CliProvider, v)}
                    onCommit={() => engine === o.id && void choose(o.id)}
                  />
                ) : undefined
              }
            />
          ))}
        </ul>
      </fieldset>
      {status && (
        <button
          type="button"
          onClick={refresh}
          className="mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg"
        >
          <RefreshCw aria-hidden size={14} strokeWidth={1.75} />
          Verificar instalação e contas de novo
        </button>
      )}
    </section>
  );
}

function EngineRow({
  option: o,
  checked,
  locked,
  onChoose,
  onKeys,
  model,
}: {
  option: EngineOption;
  checked: boolean;
  locked: boolean;
  onChoose: () => void;
  onKeys: () => void;
  model?: ReactNode;
}) {
  const descId = useId();
  const { Icon, tag } = ENGINE_META[o.id];
  const off = !!o.disabledReason;
  return (
    <li className={checked ? 'bg-accent-soft/60' : ''}>
      <label
        className={`flex items-start gap-3 px-4 py-3.5 ${
          off ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-surface-2/70'
        }`}
      >
        <input
          type="radio"
          name="engine"
          className="mt-1 size-4 shrink-0 accent-[var(--color-accent)]"
          checked={checked}
          disabled={off || locked}
          aria-describedby={descId}
          onChange={onChoose}
        />
        <Icon
          aria-hidden
          size={18}
          strokeWidth={1.75}
          className={`mt-0.5 shrink-0 ${off ? 'text-fg-muted/60' : 'text-fg-muted'}`}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={`font-medium ${off ? 'text-fg-muted' : ''}`}>{o.label}</span>
            <span className="rounded-full border border-border px-2 py-px text-xs text-fg-muted">
              {tag}
            </span>
          </span>
          <span
            id={descId}
            className={`mt-0.5 block text-sm ${off ? 'text-warn' : 'text-fg-muted'}`}
          >
            {o.id === 'api' && off
              ? 'Nenhuma chave de API configurada ainda.'
              : (o.disabledReason ?? o.hint)}
          </span>
        </span>
      </label>
      {o.id === 'api' && off && (
        <div className="-mt-1.5 pb-3.5 pl-[4.625rem]">
          <button
            type="button"
            onClick={onKeys}
            className="text-sm font-medium text-accent-text underline-offset-4 hover:underline"
          >
            Adicionar uma chave de API
          </button>
        </div>
      )}
      {checked && model && <div className="pr-4 pb-4 pl-[4.625rem]">{model}</div>}
    </li>
  );
}

function CliModelField({
  id,
  value,
  onChange,
  onCommit,
}: {
  id: CliProvider;
  value: string;
  onChange: (v: string) => void;
  onCommit: () => void;
}) {
  const p = CLI_PROVIDERS[id];
  return (
    <div className="max-w-sm">
      <label htmlFor={`m-${id}`} className={label}>
        Modelo <span className="font-normal text-fg-muted">(opcional)</span>
      </label>
      <input
        id={`m-${id}`}
        className={`${field} mt-1.5`}
        list={`l-${id}`}
        placeholder="Padrão da sua conta"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onCommit}
        onKeyDown={(e) => e.key === 'Enter' && onCommit()}
      />
      <datalist id={`l-${id}`}>
        {p.models.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      <p className={hint}>
        {p.models.length
          ? `Sugestões: ${p.models.join(', ')}. Vazio usa o padrão da conta.`
          : 'Vazio usa o modelo padrão da conta.'}
      </p>
    </div>
  );
}

/* ---------- Chaves de API ---------- */

function KeysSection({ onModel }: { onModel: () => void }) {
  const { llm, setProvider, update, clearKey, setEngine } = useSettings();
  const { engine, select, status, refresh } = useEngine();
  const [reveal, setReveal] = useState(false);
  const [msg, setMsg] = useState<Msg>();
  const [busy, setBusy] = useState(false);
  const preset = PRESETS[llm.provider];
  const none = llm.provider === 'none';
  const ready = isConfigured(llm);
  const inUse = engine === 'api';
  const missing = [
    !llm.baseUrl.trim() && 'o endereço',
    !llm.model.trim() && 'o modelo',
    preset.needsKey && !llm.apiKey.trim() && 'a chave',
  ].filter(Boolean) as string[];

  const use = async () => {
    setBusy(true);
    const r = await select('api');
    setBusy(false);
    setMsg(
      r.ok
        ? { ok: true, msg: `Pronto: as correções agora usam ${llm.model || preset.label}.` }
        : { ok: false, msg: r.message },
    );
  };

  const erase = async () => {
    clearKey();
    setReveal(false);
    // sem a chave, o motor "API" deixa de existir; o servidor também precisa esquecê-la
    if (inUse && preset.needsKey) {
      if (status) await saveServerConfig({ provider: 'none', baseUrl: '', model: '', apiKey: '' });
      setEngine('rubric');
    }
    if (status) refresh();
    setMsg({ ok: true, msg: 'Chave removida deste navegador.' });
  };

  return (
    <section>
      <SectionHead title="Chaves de API">
        Conecte um provedor com a sua própria chave. O app chama o provedor direto do navegador e
        você paga só o que usar.
      </SectionHead>

      <div className="space-y-5">
        <div className="max-w-xl">
          <label htmlFor="prov" className={label}>
            Provedor
          </label>
          <select
            id="prov"
            className={`${field} mt-1.5`}
            value={llm.provider}
            onChange={(e) => {
              setProvider(e.target.value as Provider);
              setReveal(false);
              setMsg(undefined);
            }}
          >
            <option value="none">Nenhum</option>
            <optgroup label="No seu computador">
              {LOCAL.map((p) => (
                <option key={p} value={p}>
                  {PRESETS[p].label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Na nuvem">
              {CLOUD.map((p) => (
                <option key={p} value={p}>
                  {PRESETS[p].label}
                </option>
              ))}
            </optgroup>
          </select>
          {inUse && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-ok">
              <CircleCheck aria-hidden size={16} strokeWidth={1.75} />
              <span className="text-fg">Este provedor está em uso.</span>
            </p>
          )}
        </div>

        {none ? (
          <p className="max-w-[60ch] text-sm text-fg-muted">
            Escolha um provedor para informar a chave e o modelo. Prefere não usar chave? O Claude
            Code e o Codex usam a sua assinatura;{' '}
            <button
              type="button"
              onClick={onModel}
              className="font-medium text-accent-text underline underline-offset-4"
            >
              escolha um deles em Modelo de IA
            </button>
            .
          </p>
        ) : (
          <>
            {PROVIDER_HELP[llm.provider] && (
              <p className="max-w-xl rounded-md border border-border bg-surface-2 px-3.5 py-3 text-sm text-fg-muted [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-fg">
                {PROVIDER_HELP[llm.provider]}
              </p>
            )}

            <div className="max-w-xl">
              <label htmlFor="key" className={label}>
                Chave de API{' '}
                {!preset.needsKey && (
                  <span className="font-normal text-fg-muted">(opcional neste provedor)</span>
                )}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="key"
                  type={reveal ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={preset.needsKey ? 'Cole sua chave aqui' : 'Deixe vazio se não usa'}
                  className={`${field} pr-11 font-mono text-sm`}
                  value={llm.apiKey}
                  onChange={(e) => update({ apiKey: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setReveal((r) => !r)}
                  aria-pressed={reveal}
                  disabled={!llm.apiKey}
                  title={reveal ? 'Ocultar chave' : 'Mostrar chave'}
                  className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40"
                >
                  {reveal ? (
                    <EyeOff aria-hidden size={16} strokeWidth={1.75} />
                  ) : (
                    <Eye aria-hidden size={16} strokeWidth={1.75} />
                  )}
                  <span className="sr-only">{reveal ? 'Ocultar chave' : 'Mostrar chave'}</span>
                </button>
              </div>
              <p className={`${hint} flex items-start gap-1.5`}>
                <Lock aria-hidden size={13} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                <span>Fica só neste navegador e vai direto ao provedor.</span>
              </p>
            </div>

            <div className="grid max-w-xl gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="model" className={label}>
                  Modelo
                </label>
                <input
                  id="model"
                  className={`${field} mt-1.5`}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={PRESETS[llm.provider].model || 'nome-do-modelo'}
                  value={llm.model}
                  onChange={(e) => update({ model: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="url" className={label}>
                  Endereço (URL base)
                </label>
                <input
                  id="url"
                  className={`${field} mt-1.5`}
                  autoComplete="off"
                  spellCheck={false}
                  inputMode="url"
                  value={llm.baseUrl}
                  onChange={(e) => update({ baseUrl: e.target.value })}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className={btn}
                onClick={() => void use()}
                disabled={!ready || inUse || busy}
              >
                {inUse ? (
                  <>
                    <Check aria-hidden size={16} strokeWidth={2} />
                    Em uso
                  </>
                ) : busy ? (
                  'Salvando…'
                ) : (
                  'Usar este provedor'
                )}
              </button>
              <button
                type="button"
                className={btnGhost}
                onClick={() => void erase()}
                disabled={!llm.apiKey}
              >
                <Trash2 aria-hidden size={16} strokeWidth={1.75} />
                Remover chave
              </button>
            </div>
            {!ready && missing.length > 0 && (
              <p className="text-sm text-fg-muted">
                Falta preencher {missing.join(missing.length > 2 ? ', ' : ' e ')}.
              </p>
            )}
            <Notice msg={msg} />

            <details className="group max-w-xl rounded-md border border-border">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-sm font-medium hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  aria-hidden
                  size={16}
                  strokeWidth={1.75}
                  className="text-fg-muted transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
                />
                Onde a chave fica e quais os riscos
              </summary>
              <div className="space-y-2 border-t border-border px-3.5 py-3 text-sm text-fg-muted">
                <p>
                  No navegador, a chave fica só no <code className="font-mono">localStorage</code> e
                  vai direto ao provedor escolhido. Se você usar este provedor com o servidor local
                  rodando, a chave também é gravada no arquivo dele e nunca volta para a tela.
                </p>
                <p>
                  Qualquer script malicioso rodando nesta página (XSS) conseguiria ler a chave. Use
                  uma chave só para este projeto, com limite de gasto, e nunca a de produção.
                </p>
              </div>
            </details>
          </>
        )}
      </div>
    </section>
  );
}

/* ---------- Aparência ---------- */

function AppearanceSection() {
  const { choice, setTheme } = useTheme();
  const options: { id: ThemeChoice; label: string }[] = [
    { id: 'system', label: 'Sistema' },
    ...THEMES.map((t) => ({ id: t.id, label: t.label })),
  ];
  return (
    <section>
      <SectionHead title="Aparência">
        &quot;Sistema&quot; acompanha o claro ou escuro do seu computador. A escolha vale só para
        este navegador.
      </SectionHead>
      <fieldset>
        <legend className="text-[15px] font-semibold">Tema</legend>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {options.map((o) => (
            <label
              key={o.id}
              className="group cursor-pointer rounded-lg border border-border bg-surface p-1.5 transition-colors hover:border-border-strong has-[:checked]:border-accent has-[:checked]:ring-1 has-[:checked]:ring-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
            >
              <input
                type="radio"
                name="tema"
                className="sr-only"
                checked={choice === o.id}
                onChange={() => setTheme(o.id)}
              />
              {o.id === 'system' ? (
                <span aria-hidden className="relative block">
                  <ThemePreview swatch={THEMES[0].swatch} />
                  <span className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">
                    <ThemePreview swatch={THEMES[1].swatch} />
                  </span>
                </span>
              ) : (
                <ThemePreview swatch={THEMES.find((t) => t.id === o.id)!.swatch} />
              )}
              <span className="flex items-center justify-between gap-1 px-1 pt-2 pb-0.5 text-sm font-medium">
                <span className="flex items-center gap-1.5">
                  {o.id === 'system' && (
                    <Monitor aria-hidden size={14} strokeWidth={1.75} className="text-fg-muted" />
                  )}
                  {o.label}
                </span>
                {choice === o.id && (
                  <Check aria-hidden size={15} strokeWidth={2.25} className="text-accent-text" />
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

/** Miniatura da interface: barra lateral, linhas de texto e o botão de ação na cor do tema. */
function ThemePreview({ swatch: [bg, surface, fg, accent] }: { swatch: readonly string[] }) {
  return (
    <span
      aria-hidden
      className="flex h-20 overflow-hidden rounded-md border border-black/10"
      style={{ background: bg }}
    >
      <span className="flex w-1/4 flex-col gap-1 p-1.5" style={{ background: surface }}>
        <span className="h-1 w-full rounded-full opacity-60" style={{ background: fg }} />
        <span className="h-1 w-3/4 rounded-full opacity-30" style={{ background: fg }} />
        <span className="h-1 w-3/4 rounded-full opacity-30" style={{ background: fg }} />
      </span>
      <span className="flex flex-1 flex-col justify-center gap-1.5 px-2.5">
        <span className="h-1.5 w-3/4 rounded-full opacity-80" style={{ background: fg }} />
        <span className="h-1 w-full rounded-full opacity-30" style={{ background: fg }} />
        <span className="mt-1 h-3 w-8 rounded-full" style={{ background: accent }} />
      </span>
    </span>
  );
}

/* ---------- Dados ---------- */

function DataSection() {
  const [msg, setMsg] = useState<Msg>();
  return (
    <section>
      <SectionHead title="Dados">
        Seu progresso, plano e grafo ficam neste navegador, sem conta nem nuvem. Com o app rodando
        no seu computador (npm run dev), uma cópia é salva em data/progress.json e o app oferece
        restaurá-la se você limpar o cache ou abrir outro navegador. Para levar a outro computador,
        exporte.
      </SectionHead>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        <DataRow
          title="Exportar dados"
          text="Baixa um arquivo JSON com seu progresso, para guardar ou levar a outro computador. A chave de API não vai junto."
        >
          <button type="button" className={btnGhost} onClick={downloadBackup}>
            <Download aria-hidden size={16} strokeWidth={1.75} />
            Baixar cópia
          </button>
        </DataRow>
        <DataRow
          title="Importar dados"
          text="Restaura um arquivo exportado antes. O progresso atual deste navegador é substituído."
        >
          <label
            className={`${btnGhost} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent`}
          >
            <Upload aria-hidden size={16} strokeWidth={1.75} />
            Restaurar arquivo
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  restoreBackup(await f.text());
                } catch (err) {
                  setMsg({ ok: false, msg: (err as Error).message });
                }
                e.target.value = '';
              }}
            />
          </label>
        </DataRow>
      </ul>
      <div className="mt-3">
        <Notice msg={msg} />
      </div>
    </section>
  );
}

function DataRow({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 max-w-[52ch] text-sm text-fg-muted">{text}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}

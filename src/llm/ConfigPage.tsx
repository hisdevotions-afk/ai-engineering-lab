import { useState } from 'react';
import { btn, btnGhost, Callout, Card } from '@/features/learn/parts';
import { CLI_PROVIDERS, type CliProvider } from '@/open/providers';
import { saveServerConfig } from '@/open/client';
import { downloadBackup, restoreBackup } from '@/store/backup';
import { useSettings } from '@/store/settings';
import { THEMES, useTheme } from '@/ui';
import { isConfigured, PRESETS, type Provider } from './adapter';
import { engineLabel } from './engine';
import { useEngine } from './useEngine';

const PROVIDER_HELP: Partial<Record<Provider, string>> = {
  ollama:
    'Instale o Ollama, baixe um modelo (ex.: ollama pull llama3.1) e libere este site: OLLAMA_ORIGINS=<endereço deste site> ollama serve. Sem isso o navegador bloqueia a chamada (CORS).',
  lmstudio: 'No LM Studio, ligue o servidor local e habilite CORS nas configurações dele.',
  custom:
    'Informe a URL base de qualquer servidor com /chat/completions no formato OpenAI (vLLM, llama.cpp, Groq, Together, Mistral, DeepSeek…), o nome do modelo e, se exigir, a chave. O servidor precisa aceitar chamadas do navegador (CORS).',
};

const field = 'mt-1 w-full rounded-md border border-border bg-surface p-2 text-fg';
type Msg = { ok: boolean; msg: string };

export function ConfigPage() {
  const { llm, setProvider, update, clearKey, cliModels, setCliModel, setEngine } = useSettings();
  const { engine, options, select, status, refresh, completer } = useEngine();
  const label = (id: Parameters<typeof engineLabel>[0]) => engineLabel(id, llm, cliModels);
  const activeIssue = options.find((option) => option.id === engine)?.disabledReason;
  const [test, setTest] = useState<Msg>();
  const [pick, setPick] = useState<Msg>();
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string>();
  const [backupMsg, setBackupMsg] = useState<string>();
  const off = llm.provider === 'none';
  const apiReady: boolean = isConfigured(llm);

  const choose = async (id: (typeof options)[number]['id']) => {
    setPick(undefined);
    setPending(id);
    const r = await select(id);
    setPending(undefined);
    setPick(r.ok ? { ok: true, msg: `Motor ativo: ${label(id)}.` } : { ok: false, msg: r.message });
  };

  const run = async () => {
    if (!completer || activeIssue) return;
    setBusy(true);
    setTest(undefined);
    try {
      const out = await completer('Responda apenas: ok');
      setTest({ ok: true, msg: `Conexão funcionou. Resposta: “${out.slice(0, 60)}”` });
    } catch (e) {
      setTest({ ok: false, msg: `Falhou: ${(e as Error).message}` });
    }
    setBusy(false);
  };

  const eraseKey = async () => {
    clearKey();
    setTest(undefined);
    // sem a chave, o motor "API" deixa de existir; o servidor também precisa esquecê-la
    if (engine === 'api' && PRESETS[llm.provider].needsKey) {
      if (status) await saveServerConfig({ provider: 'none', baseUrl: '', model: '', apiKey: '' });
      setEngine('rubric');
      refresh();
    } else if (status) {
      refresh();
    }
    setPick({ ok: true, msg: 'Chave apagada deste navegador.' });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Modelo de IA (opcional)</h1>
      <p className="text-fg-muted">
        O app funciona sem modelo e corrige as respostas abertas com uma rubrica fixa. Com um
        modelo, a correção fica mais precisa e você pode gerar trilhas sobre temas novos de
        engenharia. Dá para usar sua conta ChatGPT pelo Codex, o Claude Code instalado, uma API ou
        um modelo local.
      </p>
      <Callout
        tone={activeIssue ? 'warn' : engine === 'rubric' ? 'info' : 'ok'}
        title={
          activeIssue
            ? 'Motor indisponível'
            : engine === 'rubric'
              ? 'Funcionando sem LLM'
              : `Motor ativo: ${label(engine)}`
        }
      >
        {activeIssue ??
          (engine === 'rubric'
            ? 'As respostas abertas são corrigidas por uma rubrica fixa.'
            : 'Este motor corrige as respostas abertas e gera trilhas de temas novos. Se ele falhar, a rubrica assume.')}
      </Callout>

      <Card className="space-y-3">
        <fieldset className="space-y-2">
          <legend className="text-lg font-semibold">Motor de IA</legend>
          {options.map((o) => {
            const descId = `eng-${o.id}`;
            const isCli = o.id === 'claude-cli' || o.id === 'codex-cli';
            return (
              <div key={o.id} className="rounded-md border border-border p-3">
                <label className={`flex items-start gap-3 ${o.disabledReason ? 'opacity-70' : ''}`}>
                  <input
                    type="radio"
                    name="engine"
                    className="mt-1 size-4 accent-[var(--color-accent)]"
                    checked={(pending ?? engine) === o.id}
                    disabled={!!o.disabledReason || pending !== undefined}
                    aria-describedby={descId}
                    onChange={() => choose(o.id)}
                  />
                  <span>
                    <span className="block font-medium">{o.label}</span>
                    <span id={descId} className="block text-sm text-fg-muted">
                      {o.disabledReason ?? o.hint}
                    </span>
                  </span>
                </label>
                {isCli && (
                  <div className="mt-2 pl-7">
                    <label htmlFor={`m-${o.id}`} className="text-sm">
                      Modelo (opcional)
                    </label>
                    <input
                      id={`m-${o.id}`}
                      className={field}
                      list={`l-${o.id}`}
                      placeholder="padrão da sua conta"
                      value={cliModels[o.id as CliProvider]}
                      onChange={(e) => setCliModel(o.id as CliProvider, e.target.value)}
                      onBlur={() => engine === o.id && choose(o.id)}
                    />
                    <datalist id={`l-${o.id}`}>
                      {CLI_PROVIDERS[o.id as CliProvider].models.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                    <p className="mt-1 text-sm text-fg-muted">
                      {CLI_PROVIDERS[o.id as CliProvider].hint}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </fieldset>
        <p className="text-sm text-fg-muted">
          O servidor local usa o login do Codex sem repassar o token da sua conta para o app, e o
          teste de conexão confirma se a conta tem acesso ao modelo escolhido.
        </p>
        {status && (
          <button type="button" className={btnGhost} onClick={refresh}>
            Verificar conta e instalação novamente
          </button>
        )}
        <div aria-live="polite">
          {pick && <Callout tone={pick.ok ? 'ok' : 'warn'}>{pick.msg}</Callout>}
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Provedor de API (com chave)</h2>
        <div>
          <label htmlFor="prov" className="font-medium">
            Provedor
          </label>
          <select
            id="prov"
            className={field}
            value={llm.provider}
            onChange={(e) => setProvider(e.target.value as Provider)}
          >
            {(Object.keys(PRESETS) as Provider[]).map((p) => (
              <option key={p} value={p}>
                {PRESETS[p].label}
              </option>
            ))}
          </select>
        </div>
        {PROVIDER_HELP[llm.provider] && (
          <p className="text-sm text-fg-muted">{PROVIDER_HELP[llm.provider]}</p>
        )}
        {!off && (
          <>
            <div>
              <label htmlFor="url" className="font-medium">
                URL base
              </label>
              <input
                id="url"
                className={field}
                value={llm.baseUrl}
                onChange={(e) => update({ baseUrl: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="model" className="font-medium">
                Modelo
              </label>
              <input
                id="model"
                className={field}
                value={llm.model}
                onChange={(e) => update({ model: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="key" className="font-medium">
                Chave de API{' '}
                {PRESETS[llm.provider].needsKey ? '' : '(não necessária neste provedor)'}
              </label>
              <input
                id="key"
                type="password"
                autoComplete="off"
                className={field}
                value={llm.apiKey}
                onChange={(e) => update({ apiKey: e.target.value })}
              />
              <p className="mt-1 text-sm text-fg-muted">
                No navegador, a chave fica só no <code>localStorage</code> e vai direto ao provedor
                escolhido. Se você ativar este motor com o servidor local rodando, a chave também é
                gravada no arquivo dele, nunca devolvida à tela.
              </p>
              <p className="mt-1 text-sm text-fg-muted">
                Risco: qualquer script malicioso rodando nesta página (XSS) conseguiria ler a chave.
                Use uma chave própria para este projeto, com limite de gasto, e nunca a de produção.
              </p>
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            className={btn}
            onClick={() => choose('api')}
            disabled={!apiReady || engine === 'api'}
          >
            {engine === 'api' ? 'Em uso' : 'Usar este provedor'}
          </button>
          <button className={btnGhost} onClick={run} disabled={!completer || busy || !!activeIssue}>
            {busy ? 'Testando…' : 'Testar o motor ativo'}
          </button>
          <button className={btnGhost} onClick={eraseKey} disabled={!llm.apiKey}>
            Apagar chave
          </button>
        </div>
        {!apiReady && !off && (
          <p className="text-sm text-fg-muted">
            Preencha URL base e modelo{PRESETS[llm.provider].needsKey ? ' e a chave' : ''} para
            poder usar este provedor.
          </p>
        )}
        {!completer && (
          <p className="text-sm text-fg-muted">Escolha um motor acima para poder testá-lo.</p>
        )}
        <div aria-live="polite">
          {test && <Callout tone={test.ok ? 'ok' : 'warn'}>{test.msg}</Callout>}
        </div>
      </Card>

      <Appearance />

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Seus dados</h2>
        <p className="text-sm text-fg-muted">
          Seu progresso e seu grafo ficam só neste navegador. Baixe uma cópia para guardar ou levar
          a outro computador; a chave do modelo não vai junto.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button className={btn} onClick={downloadBackup}>
            Baixar cópia dos dados
          </button>
          <label
            className={`${btnGhost} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent`}
          >
            Restaurar de um arquivo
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
                  setBackupMsg((err as Error).message);
                }
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {backupMsg && <Callout tone="warn">{backupMsg}</Callout>}
      </Card>
    </div>
  );
}

function Appearance() {
  const { theme, setTheme } = useTheme();
  return (
    <Card className="space-y-3">
      <fieldset>
        <legend className="text-lg font-semibold">Aparência</legend>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {THEMES.map((t) => (
            <label
              key={t.id}
              className="cursor-pointer rounded-lg border border-border p-2 has-[:checked]:border-accent has-[:checked]:ring-1 has-[:checked]:ring-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
            >
              <input
                type="radio"
                name="tema"
                className="sr-only"
                checked={theme === t.id}
                onChange={() => setTheme(t.id)}
              />
              <span
                aria-hidden
                className="flex h-14 items-end gap-1.5 rounded-md border border-border p-2"
                style={{ background: t.swatch[0] }}
              >
                <span className="h-2 w-8 rounded-full" style={{ background: t.swatch[1] }} />
                <span className="size-3 rounded-full" style={{ background: t.swatch[2] }} />
              </span>
              <span className="mt-1.5 block text-sm font-medium">{t.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </Card>
  );
}

import { useState } from 'react';
import { btn, btnGhost, Callout, Card } from '@/features/learn/parts';
import { useSettings } from '@/store/settings';
import { complete, isConfigured, PRESETS, timeoutSignal, type Provider } from './adapter';

export function ConfigPage() {
  const { llm, setProvider, update, clearKey } = useSettings();
  const [test, setTest] = useState<{ ok: boolean; msg: string }>();
  const [busy, setBusy] = useState(false);
  const active = isConfigured(llm);

  const run = async () => {
    setBusy(true);
    setTest(undefined);
    try {
      const out = await complete(llm, 'Responda apenas: ok', { signal: timeoutSignal(30_000) });
      setTest({ ok: true, msg: `Conexão funcionou. Resposta: “${out.slice(0, 60)}”` });
    } catch (e) {
      setTest({ ok: false, msg: `Falhou: ${(e as Error).message}` });
    }
    setBusy(false);
  };

  const field = 'mt-1 w-full rounded-md border border-border bg-surface p-2 text-fg';
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Configurar LLM (opcional)</h1>
      <Callout tone={active ? 'ok' : 'info'} title={active ? 'LLM ativo' : 'Funcionando sem LLM'}>
        {active
          ? 'Respostas livres serão avaliadas pelo seu modelo (com a rubrica como plano B).'
          : 'Sem chave, tudo funciona: respostas livres são avaliadas por uma rubrica determinística.'}
      </Callout>
      <Card className="space-y-4">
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
            Chave de API {PRESETS[llm.provider].needsKey ? '' : '(não necessária neste provedor)'}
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
            A chave fica apenas no <code>localStorage</code> deste navegador. Ela é enviada somente
            ao provedor escolhido, direto do seu navegador, e nunca a nenhum outro servidor.
          </p>
          <p className="mt-1 text-sm text-fg-muted">
            Risco: qualquer script malicioso rodando nesta página (XSS) conseguiria ler a chave. Use
            uma chave própria para este projeto, com limite de gasto, e nunca a de produção.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className={btn} onClick={run} disabled={!active || busy}>
            {busy ? 'Testando…' : 'Testar conexão'}
          </button>
          <button
            className={btnGhost}
            onClick={() => {
              clearKey();
              setTest(undefined);
            }}
          >
            Apagar chave
          </button>
        </div>
        {test && <Callout tone={test.ok ? 'ok' : 'warn'}>{test.msg}</Callout>}
      </Card>
    </div>
  );
}

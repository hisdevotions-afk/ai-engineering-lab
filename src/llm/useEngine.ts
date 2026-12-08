// Estado e ações do seletor de motor: usado pelo menu do chat, pela barra lateral e pela tela de configuração.
import { useCallback, useMemo } from 'react';
import { isConfigured, PRESETS, type LlmConfig } from '@/llm/adapter';
import { fetchStatus, saveServerConfig, useServerStatus, type ServerStatus } from '@/open/client';
import { CLI_PROVIDERS, CODEX_LOGIN_HINT, type ServerConfig } from '@/open/providers';
import { useSettings } from '@/store/settings';
import { effectiveEngine, engineLabel, makeCompleter, type Engine } from './engine';

export interface EngineOption {
  id: Engine;
  label: string;
  hint: string;
  /** Preenchido quando a opção não pode ser escolhida agora: explica por quê. */
  disabledReason?: string;
}

const NONE: ServerConfig = { provider: 'none', baseUrl: '', model: '', apiKey: '' };

export function buildOptions(
  llm: LlmConfig,
  status: ServerStatus | null | undefined,
): EngineOption[] {
  const noServer = 'Precisa do servidor local (npm run build && npm start).';
  const cli = (id: 'claude-cli' | 'codex-cli', key: 'claude' | 'codex'): EngineOption => ({
    id,
    label: CLI_PROVIDERS[id].label,
    hint:
      id === 'codex-cli'
        ? 'Conta ChatGPT reconhecida. O acesso ao modelo e a cota são definidos pelo provedor.'
        : 'Usa a autenticação e a cobrança configuradas no Claude Code.',
    disabledReason:
      status === null
        ? noServer
        : status === undefined
          ? 'Verificando o servidor local…'
          : !status.cli[key].installed
            ? `${CLI_PROVIDERS[id].command} não foi encontrado neste computador.`
            : key === 'codex' && status.cli.codex.account !== 'chatgpt'
              ? status.cli.codex.account === 'api-key'
                ? `O Codex está usando chave de API. ${CODEX_LOGIN_HINT}`
                : CODEX_LOGIN_HINT
              : undefined,
  });
  return [
    { id: 'rubric', label: 'Rubrica local (sem LLM)', hint: 'Funciona offline, sem custo.' },
    {
      id: 'api',
      label: isConfigured(llm)
        ? `API: ${llm.model || PRESETS[llm.provider].label}`
        : 'API com chave (OpenAI, Anthropic, Ollama…)',
      hint: 'Usa a sua chave, direto do navegador.',
      disabledReason: isConfigured(llm)
        ? undefined
        : 'Configure um provedor de API em Configurações.',
    },
    cli('claude-cli', 'claude'),
    cli('codex-cli', 'codex'),
  ];
}

export function useEngine() {
  const llm = useSettings((s) => s.llm);
  const stored = useSettings((s) => s.engine);
  const cliModels = useSettings((s) => s.cliModels);
  const setEngine = useSettings((s) => s.setEngine);
  const update = useSettings((s) => s.update);
  const setCliModel = useSettings((s) => s.setCliModel);
  const { status, refresh } = useServerStatus();

  const engine = effectiveEngine(stored, llm);
  const options = useMemo(() => buildOptions(llm, status), [llm, status]);
  // status ainda carregando: pergunta ao servidor agora, senão a escolha ficaria só no navegador
  const hasServer = useCallback(
    async () => Boolean(status === undefined ? await fetchStatus() : status),
    [status],
  );

  /** Escolhe o motor e, havendo servidor local, grava a mesma escolha nele (geração de trilhas). */
  const select = useCallback(
    async (id: Engine): Promise<{ ok: true } | { ok: false; message: string }> => {
      const opt = options.find((o) => o.id === id);
      if (opt?.disabledReason) return { ok: false, message: opt.disabledReason };
      if (await hasServer()) {
        const payload: ServerConfig =
          id === 'rubric'
            ? NONE
            : id === 'api'
              ? llm
              : { provider: id, baseUrl: '', model: cliModels[id].trim(), apiKey: '' };
        const r = await saveServerConfig(payload);
        if (!r.ok) return r;
        refresh();
      }
      setEngine(id);
      return { ok: true };
    },
    [options, hasServer, llm, cliModels, setEngine, refresh],
  );

  /** Troca o modelo do motor ativo e, havendo servidor local, grava a mesma escolha nele. */
  const setModel = useCallback(
    async (raw: string): Promise<{ ok: true } | { ok: false; message: string }> => {
      const model = raw.trim();
      if (engine === 'rubric') return { ok: false, message: 'A rubrica não usa modelo.' };
      if (model.length > 80) return { ok: false, message: 'Nome de modelo longo demais.' };
      const server = await hasServer();
      if (engine === 'api') {
        if (!model) return { ok: false, message: 'Informe o nome do modelo.' };
        if (server) {
          const r = await saveServerConfig({ ...llm, model });
          if (!r.ok) return r;
          refresh();
        }
        update({ model });
        return { ok: true };
      }
      if (server) {
        const r = await saveServerConfig({ provider: engine, baseUrl: '', model, apiKey: '' });
        if (!r.ok) return r;
        refresh();
      }
      setCliModel(engine, model);
      return { ok: true };
    },
    [engine, llm, hasServer, refresh, update, setCliModel],
  );

  return {
    engine,
    llm,
    cliModels,
    setModel,
    label: engineLabel(engine, llm, cliModels),
    options,
    select,
    status,
    refresh,
    /** Função que chama o modelo ativo (undefined na rubrica). */
    completer: useMemo(() => makeCompleter(engine, llm), [engine, llm]),
  };
}

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultConfig, isConfigured, PRESETS, type LlmConfig, type Provider } from '@/llm/adapter';
import { isEngine, type Engine } from '@/llm/engine';
import { CLI_PROVIDERS, type CliProvider } from '@/open/providers';
import { storage } from './storage';

type CliModels = Record<CliProvider, string>;
const DEFAULT_CLI_MODELS: CliModels = { 'claude-cli': 'sonnet', 'codex-cli': '' };

interface SettingsState {
  llm: LlmConfig;
  /** Motor ativo (avaliação, laboratórios e geração de trilhas). */
  engine: Engine;
  cliModels: CliModels;
  setEngine: (e: Engine) => void;
  setCliModel: (k: CliProvider, model: string) => void;
  setProvider: (p: Provider) => void;
  update: (patch: Partial<LlmConfig>) => void;
  clearKey: () => void;
}

export const SETTINGS_VERSION = 1;

/** Aceita qualquer lixo vindo do localStorage; valor inválido volta ao padrão. */
type Persisted = Pick<SettingsState, 'llm' | 'engine' | 'cliModels'>;

export function sanitizeSettings(raw: unknown): Persisted {
  const llm = typeof raw === 'object' && raw !== null ? (raw as { llm?: unknown }).llm : undefined;
  if (typeof llm !== 'object' || llm === null)
    return { llm: defaultConfig(), engine: 'rubric', cliModels: { ...DEFAULT_CLI_MODELS } };
  const r = llm as Record<string, unknown>;
  const provider: Provider =
    typeof r.provider === 'string' && Object.hasOwn(PRESETS, r.provider)
      ? (r.provider as Provider)
      : 'none';
  const base = defaultConfig(provider);
  const str = (x: unknown, d: string) => (typeof x === 'string' ? x : d);
  const cfg: LlmConfig = {
    provider,
    baseUrl: str(r.baseUrl, base.baseUrl),
    model: str(r.model, base.model),
    apiKey: str(r.apiKey, ''),
  };
  const top = raw as { engine?: unknown; cliModels?: Record<string, unknown> | null };
  // estado antigo (sem `engine`): quem já tinha um provedor configurado continua com ele
  const engine: Engine = isEngine(top.engine) ? top.engine : isConfigured(cfg) ? 'api' : 'rubric';
  const cliModels = { ...DEFAULT_CLI_MODELS };
  for (const k of Object.keys(CLI_PROVIDERS) as CliProvider[]) {
    const m = top.cliModels?.[k];
    if (typeof m === 'string' && m.length <= 80) cliModels[k] = m;
  }
  return { llm: cfg, engine, cliModels };
}

export function migrateSettings(persisted: unknown, version: number): Persisted {
  if (version < 1)
    return { llm: defaultConfig(), engine: 'rubric', cliModels: { ...DEFAULT_CLI_MODELS } };
  return sanitizeSettings(persisted);
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      llm: defaultConfig(),
      engine: 'rubric',
      cliModels: { ...DEFAULT_CLI_MODELS },
      setEngine: (engine) => set({ engine }),
      setCliModel: (k, model) => set((s) => ({ cliModels: { ...s.cliModels, [k]: model } })),
      // a chave é do provedor em que foi emitida: trocar de provedor NÃO a leva junto
      setProvider: (p) =>
        set((s) => ({
          llm: { ...defaultConfig(p), apiKey: p === s.llm.provider ? s.llm.apiKey : '' },
        })),
      update: (patch) => set((s) => ({ llm: { ...s.llm, ...patch } })),
      clearKey: () => set((s) => ({ llm: { ...s.llm, apiKey: '' } })),
    }),
    {
      name: 'ael-settings',
      version: SETTINGS_VERSION,
      storage,
      partialize: (s) => ({ llm: s.llm, engine: s.engine, cliModels: s.cliModels }),
      migrate: (p, v) => migrateSettings(p, v) as SettingsState,
      // vale também quando a versão é a atual: nunca confie no que está no localStorage
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
    },
  ),
);

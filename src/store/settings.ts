import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultConfig, PRESETS, type LlmConfig, type Provider } from '@/llm/adapter';
import { storage } from './storage';

interface SettingsState {
  llm: LlmConfig;
  setProvider: (p: Provider) => void;
  update: (patch: Partial<LlmConfig>) => void;
  clearKey: () => void;
}

export const SETTINGS_VERSION = 1;

/** Aceita qualquer lixo vindo do localStorage; valor inválido volta ao padrão. */
export function sanitizeSettings(raw: unknown): Pick<SettingsState, 'llm'> {
  const llm = typeof raw === 'object' && raw !== null ? (raw as { llm?: unknown }).llm : undefined;
  if (typeof llm !== 'object' || llm === null) return { llm: defaultConfig() };
  const r = llm as Record<string, unknown>;
  const provider: Provider =
    typeof r.provider === 'string' && Object.hasOwn(PRESETS, r.provider)
      ? (r.provider as Provider)
      : 'openai';
  const base = defaultConfig(provider);
  const str = (x: unknown, d: string) => (typeof x === 'string' ? x : d);
  return {
    llm: {
      provider,
      baseUrl: str(r.baseUrl, base.baseUrl),
      model: str(r.model, base.model),
      apiKey: str(r.apiKey, ''),
    },
  };
}

export function migrateSettings(persisted: unknown, version: number): Pick<SettingsState, 'llm'> {
  if (version < 1) return { llm: defaultConfig() };
  return sanitizeSettings(persisted);
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      llm: defaultConfig(),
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
      partialize: (s) => ({ llm: s.llm }),
      migrate: (p, v) => migrateSettings(p, v) as SettingsState,
      // vale também quando a versão é a atual: nunca confie no que está no localStorage
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
    },
  ),
);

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

export function migrateSettings(persisted: unknown, version: number): Pick<SettingsState, 'llm'> {
  const fresh = { llm: defaultConfig() };
  if (version < 1 || typeof persisted !== 'object' || persisted === null) return fresh;
  const llm = (persisted as { llm?: Partial<LlmConfig> }).llm;
  if (typeof llm !== 'object' || llm === null) return fresh;
  const provider: Provider = llm.provider && llm.provider in PRESETS ? llm.provider : 'openai';
  const base = defaultConfig(provider);
  const str = (x: unknown, d: string) => (typeof x === 'string' ? x : d);
  return {
    llm: {
      provider,
      baseUrl: str(llm.baseUrl, base.baseUrl),
      model: str(llm.model, base.model),
      apiKey: str(llm.apiKey, ''),
    },
  };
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
    },
  ),
);

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultConfig, type LlmConfig, type Provider } from '@/llm/adapter';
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
  return { llm: { ...fresh.llm, ...llm } };
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      llm: defaultConfig(),
      setProvider: (p) => set((s) => ({ llm: { ...defaultConfig(p), apiKey: s.llm.apiKey } })),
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

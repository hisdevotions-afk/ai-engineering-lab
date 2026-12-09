import { createJSONStorage, type StateStorage } from 'zustand/middleware';
import { scheduleMirror } from './mirror';

const memory = new Map<string, string>();
const memoryStorage: StateStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

/** localStorage no navegador; memória nos testes (Node). */
export const storage = createJSONStorage(() => {
  try {
    if (typeof localStorage !== 'undefined')
      return {
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => {
          localStorage.setItem(k, v);
          scheduleMirror();
        },
        removeItem: (k) => localStorage.removeItem(k),
      } satisfies StateStorage;
  } catch {
    /* acesso bloqueado: cai na memória */
  }
  return memoryStorage;
});

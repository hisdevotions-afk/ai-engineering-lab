// Currículo vivo: núcleo verificado + conceitos gerados no modo aberto (vindos do servidor local).
// Leitura síncrona do localStorage para que a hidratação do store do aluno já enxergue ids gerados.
import { useSyncExternalStore } from 'react';
import { buildCurriculum, type Curriculum } from '@/engine/curriculum';
import type { Concept } from '@/engine/types';
import { CONCEPTS } from '.';

const KEY = 'ael-open-concepts';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function createRegistry(core: Concept[], storage?: Store) {
  let open: Concept[] = [];
  let current = buildCurriculum(core);
  const listeners = new Set<() => void>();

  /** Aplica a lista só se a DAG fechar com o núcleo; senão descarta (dado velho ou corrompido). */
  const apply = (list: Concept[]): boolean => {
    const coreIds = new Set(core.map((c) => c.id));
    const clean = list.filter((c) => c && typeof c.id === 'string' && !coreIds.has(c.id));
    try {
      current = buildCurriculum([...core, ...clean]);
      open = clean;
      return true;
    } catch {
      return false;
    }
  };

  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? '[]') as unknown;
    if (Array.isArray(saved)) apply(saved as Concept[]);
  } catch {
    /* armazenamento ilegível: começa só com o núcleo */
  }

  return {
    get: (): Curriculum => current,
    open: (): readonly Concept[] => open,
    /** Junta conceitos novos aos existentes (mesmo id substitui). Devolve false se a DAG não fechar. */
    merge(fresh: Concept[]): boolean {
      const ids = new Set(fresh.map((c) => c.id));
      const before = { open, current };
      if (!apply([...open.filter((c) => !ids.has(c.id)), ...fresh])) return false;
      try {
        storage?.setItem(KEY, JSON.stringify(open));
      } catch {
        /* sem espaço: segue só em memória */
      }
      if (before.current !== current) listeners.forEach((l) => l());
      return true;
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
}

const browserStorage = (): Store | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

export const registry = createRegistry(CONCEPTS, browserStorage());
export const getCurriculum = registry.get;
export const mergeOpenConcepts = registry.merge;
/** Currículo atual; o componente re-renderiza quando chegam conceitos novos. */
export const useCurriculum = (): Curriculum =>
  useSyncExternalStore(registry.subscribe, registry.get, registry.get);

/** Busca no servidor local os conceitos já gerados. Sem servidor (preview estático), não faz nada. */
export async function syncOpenConcepts(fetchImpl: typeof fetch = fetch): Promise<void> {
  try {
    const res = await fetchImpl('/api/open/concepts');
    if (!res.ok) return;
    const j = (await res.json()) as { concepts?: Concept[] };
    if (Array.isArray(j.concepts) && j.concepts.length) registry.merge(j.concepts);
  } catch {
    /* sem servidor: só o núcleo e o que já estava em cache */
  }
}

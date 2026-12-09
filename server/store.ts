// Persistência local do servidor: arquivos JSON em AEL_DATA_DIR. Escrita atômica; a chave só em config.json (0600).
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Concept } from '@/engine/types';
import type { Backup } from '@/store/backup';
import { defaultConfig } from '@/llm/adapter';
import type { ServerConfig } from '@/open/providers';

async function writeAtomic(file: string, data: string, mode?: number) {
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, data, { mode: mode ?? 0o644 });
  if (mode !== undefined) await chmod(tmp, mode);
  await rename(tmp, file);
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return fallback; // ausente ou corrompido: recomeça do padrão (o próximo salvamento sobrescreve)
  }
}

export function createStore(dataDir: string) {
  const configFile = join(dataDir, 'config.json');
  const conceptsFile = join(dataDir, 'open-concepts.json');
  const progressFile = join(dataDir, 'progress.json');
  const ensure = () => mkdir(dataDir, { recursive: true });
  return {
    async getConfig(): Promise<ServerConfig> {
      const c = await readJson<Partial<ServerConfig>>(configFile, {});
      return { ...defaultConfig(), ...c };
    },
    async setConfig(c: ServerConfig) {
      await ensure();
      await writeAtomic(configFile, JSON.stringify(c, null, 2), 0o600);
    },
    async getConcepts(): Promise<Concept[]> {
      const j = await readJson<{ concepts?: Concept[] }>(conceptsFile, {});
      return Array.isArray(j.concepts) ? j.concepts.filter((c) => typeof c?.id === 'string') : [];
    },
    /** Cópia do progresso do navegador: sobrevive a limpar o cache ou trocar de navegador. */
    getProgress: () => readJson<Backup | null>(progressFile, null),
    async setProgress(b: Backup) {
      await ensure();
      await writeAtomic(progressFile, JSON.stringify(b), 0o600);
    },
    /** Concepts novos substituem os de mesmo id; os demais permanecem. */
    async addConcepts(fresh: Concept[]): Promise<Concept[]> {
      await ensure();
      const ids = new Set(fresh.map((c) => c.id));
      const all = [...(await this.getConcepts()).filter((c) => !ids.has(c.id)), ...fresh];
      await writeAtomic(conceptsFile, JSON.stringify({ concepts: all }));
      return all;
    },
  };
}
export type Store = ReturnType<typeof createStore>;

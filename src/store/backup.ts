/** Cópia dos dados do aluno (progresso, grafo) em um arquivo JSON legível. */
const PREFIX = 'ael-';
/** A chave de LLM nunca entra no arquivo: ele pode ser compartilhado ou ir para um repositório. */
const EXCLUDED = new Set(['ael-settings']);
const MAX_BYTES = 5_000_000;

export interface Backup {
  app: 'ai-engineering-lab';
  version: 1;
  exportedAt: string;
  data: Record<string, string>;
}

export const isBackupKey = (k: string) => k.startsWith(PREFIX) && !EXCLUDED.has(k);

export function buildBackup(entries: Record<string, string>, now = new Date()): Backup {
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(entries)) if (isBackupKey(k)) data[k] = v;
  return { app: 'ai-engineering-lab', version: 1, exportedAt: now.toISOString(), data };
}

/** Valida o arquivo e devolve só as entradas aceitáveis. Lança Error com mensagem para o aluno. */
export function parseBackup(text: string): Record<string, string> {
  if (text.length > MAX_BYTES) throw new Error('Arquivo grande demais.');
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  const b = j as Partial<Backup> | null;
  if (
    !b ||
    b.app !== 'ai-engineering-lab' ||
    b.version !== 1 ||
    typeof b.data !== 'object' ||
    !b.data
  )
    throw new Error('Este não parece um backup do AI Engineering Lab.');
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(b.data))
    if (isBackupKey(k) && typeof v === 'string') out[k] = v;
  if (Object.keys(out).length === 0) throw new Error('O backup não tem dados para restaurar.');
  return out;
}

export function readLocalEntries(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(localStorage)) {
    const v = localStorage.getItem(k);
    if (v !== null) out[k] = v;
  }
  return out;
}

export function downloadBackup() {
  const blob = new Blob([JSON.stringify(buildBackup(readLocalEntries()), null, 2)], {
    type: 'application/json',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ai-engineering-lab-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Grava as entradas validadas e recarrega: as stores saneiam o que vier de fora ao iniciar. */
export function restoreBackup(text: string) {
  const entries = parseBackup(text);
  for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
  location.reload();
}

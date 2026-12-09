// Espelho do progresso no servidor local (data/progress.json): limpar o cache, usar outro navegador
// ou uma aba anônima na mesma máquina não apaga o estudo. Sem servidor (build estático), não faz nada.
import { buildBackup, parseBackup, PROGRESS_KEY, readLocalEntries, type Backup } from './backup';

const DEBOUNCE_MS = 2_000;
let state: 'checking' | 'on' | 'off' = 'checking';
let timer: ReturnType<typeof setTimeout> | undefined;
export type MirrorStatus = { on: false } | { on: true; offer?: Backup };
let ready: (s: MirrorStatus) => void = () => {};
/** `offer`: este navegador começou vazio e o servidor tem uma cópia; nada é enviado até o aluno decidir. */
export const mirrorReady = new Promise<MirrorStatus>((r) => (ready = r));

// lido antes de os stores hidratarem (storage.ts importa este módulo)
const startedEmpty = (() => {
  try {
    return !localStorage.getItem(PROGRESS_KEY);
  } catch {
    return false;
  }
})();

function push() {
  if (state !== 'on' || !localStorage.getItem(PROGRESS_KEY)) return;
  void fetch('/api/progress', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(buildBackup(readLocalEntries())),
  }).catch(() => {});
}

/** Chamado a cada gravação dos stores; agrupa as gravações em uma só ida ao servidor. */
export function scheduleMirror() {
  if (state !== 'on') return; // durante a checagem, o envio inicial de startMirror cobre
  clearTimeout(timer);
  timer = setTimeout(push, DEBOUNCE_MS);
}

export async function startMirror() {
  try {
    const res = await fetch('/api/progress');
    const j = res.ok ? ((await res.json()) as { backup?: Backup | null }) : undefined;
    if (!j || !('backup' in j)) throw new Error('sem servidor');
    if (startedEmpty && j.backup?.data?.[PROGRESS_KEY]) return ready({ on: true, offer: j.backup });
    acceptMirror();
  } catch {
    state = 'off';
    ready({ on: false });
  }
}

/** Passa a espelhar o progresso atual (e, depois de uma oferta recusada, sobrescreve a cópia). */
export function acceptMirror() {
  state = 'on';
  ready({ on: true });
  push();
}

export function restoreMirror(b: Backup) {
  for (const [k, v] of Object.entries(parseBackup(JSON.stringify(b)))) localStorage.setItem(k, v);
  location.reload();
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

import { downloadBackup } from '@/store/backup';

/** Remove todos os dados locais do app (chaves `ael-*`) e recarrega. */
export function resetLocalData() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('ael-')) localStorage.removeItem(k);
  } catch {
    /* sem acesso ao storage */
  }
  location.reload();
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="space-y-3 rounded-lg border border-danger bg-surface p-5">
        <h1 className="text-xl font-semibold tracking-tight">Algo deu errado nesta tela</h1>
        <p>
          Pode ser que um dado salvo neste navegador tenha ficado inválido. Restaurar os dados
          locais resolve, mas apaga seu progresso, seu grafo e a chave do modelo, então baixe uma
          cópia antes.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            className="rounded-md border border-border px-4 py-2 font-medium"
            onClick={downloadBackup}
          >
            Baixar cópia antes
          </button>
          <button
            className="rounded-md bg-accent px-4 py-2 font-medium text-accent-fg"
            onClick={resetLocalData}
          >
            Restaurar dados locais
          </button>
          <button
            className="rounded-md border border-border px-4 py-2 font-medium"
            onClick={() => this.setState({ error: undefined })}
          >
            Tentar de novo
          </button>
        </div>
      </div>
    );
  }
}

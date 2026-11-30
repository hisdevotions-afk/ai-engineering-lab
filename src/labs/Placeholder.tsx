import { useState } from 'react';
import type { LabProps } from './types';

/**
 * Placeholder temporário: o Da Vinci substitui cada lab pelo componente real em registry.ts.
 * Já expõe o estado mínimo do contrato (frase digitada e vizinhos) para o fluxo do agente ser testável.
 */
export function makePlaceholder(title: string) {
  return function LabPlaceholder({ task, onStateChange }: LabProps) {
    const [text, setText] = useState('');
    return (
      <div className="rounded-lg border border-dashed border-slate-400 p-6 text-slate-600">
        <p className="font-semibold">Lab “{title}” em construção.</p>
        {task && <p className="mt-2 text-sm">{task.instruction}</p>}
        <label className="mt-3 block text-sm">
          Frase de teste
          <input
            className="mt-1 block w-full rounded border border-slate-400 p-1"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onStateChange?.({
                text: e.target.value,
                nearest: e.target.value ? ['exemplo'] : [],
                model: 'didatico',
              });
            }}
          />
        </label>
      </div>
    );
  };
}

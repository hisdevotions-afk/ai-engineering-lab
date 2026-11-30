import type { LabProps } from './types';

/** Placeholder temporário: o Da Vinci substitui cada lab pelo componente real em registry.ts. */
export function makePlaceholder(title: string) {
  return function LabPlaceholder({ task }: LabProps) {
    return (
      <div className="rounded-lg border border-dashed border-slate-400 p-6 text-slate-600">
        <p className="font-semibold">Lab “{title}” em construção.</p>
        {task && <p className="mt-2 text-sm">{task.instruction}</p>}
      </div>
    );
  };
}

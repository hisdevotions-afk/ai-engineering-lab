import { cn } from './cn';

export interface StepperProps {
  steps: string[];
  /** índice do passo atual (0-based) */
  current: number;
  label?: string;
}

/** Indicador de passos. Concluído = ✓, atual = destaque, futuro = cinza; sempre com texto. */
export function Stepper({ steps, current, label = 'Progresso' }: StepperProps) {
  return (
    <ol aria-label={label} className="flex flex-wrap items-center gap-x-2 gap-y-2">
      {steps.map((s, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo';
        return (
          <li
            key={s}
            aria-current={state === 'current' ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold',
                state === 'done' && 'border-ok bg-ok-bg text-ok',
                state === 'current' && 'border-accent bg-accent text-accent-fg',
                state === 'todo' && 'border-border bg-surface-2 text-fg-muted',
              )}
            >
              <span aria-hidden="true">{state === 'done' ? '✓' : i + 1}</span>
              <span className="sr-only">
                {state === 'done' ? 'concluído' : state === 'current' ? 'passo atual' : 'pendente'}
              </span>
            </span>
            <span
              className={cn('text-sm', state === 'current' ? 'font-semibold' : 'text-fg-muted')}
            >
              {s}
            </span>
            {i < steps.length - 1 && (
              <span aria-hidden="true" className="mx-1 h-px w-6 bg-border" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

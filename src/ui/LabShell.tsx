import { createContext, useContext, type ReactNode } from 'react';
import { Callout } from './Callout';
import { Card } from './Card';

/** 'practice' esconde a apresentação do lab, que entregaria o conceito do problema. */
export const LabModeContext = createContext<'lesson' | 'practice' | 'free'>('free');

export interface LabShellProps {
  intro: ReactNode;
  /** instrução da tarefa quando o lab roda como exercício do agente */
  taskInstruction?: string;
  controls: ReactNode;
  visual: ReactNode;
  /** leitura em texto do que aconteceu (também ajuda leitores de tela) */
  reading: ReactNode;
  footer?: ReactNode;
}

/** Layout padrão dos labs: introdução → controles | visualização → leitura do resultado. */
export function LabShell({
  intro,
  taskInstruction,
  controls,
  visual,
  reading,
  footer,
}: LabShellProps) {
  const mode = useContext(LabModeContext);
  return (
    <div className="flex flex-col gap-4">
      {mode !== 'practice' && (
        <Callout kind="concept" title="Ideia do lab">
          {intro}
        </Callout>
      )}
      {taskInstruction && (
        <Callout kind="tip" title={mode === 'practice' ? 'Desafio' : 'Sua tarefa'}>
          {taskInstruction}
        </Callout>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <Card title="Controles" className="self-start">
          <div className="flex flex-col gap-4">{controls}</div>
        </Card>
        <Card title="Visualização">{visual}</Card>
      </div>
      <Card title="O que aconteceu?">
        <div aria-live="polite" className="text-sm leading-relaxed">
          {reading}
        </div>
      </Card>
      {footer}
    </div>
  );
}

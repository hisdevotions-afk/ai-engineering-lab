import type { ComponentType } from 'react';
import type { LabId, LabTask } from '@/engine/types';

export interface LabProps {
  task?: LabTask;
  /** O lab chama isto sempre que o estado observável muda; o agente verifica com task.check. */
  onStateChange?: (state: unknown) => void;
}
export type LabComponent = ComponentType<LabProps>;

export interface LabEntry {
  id: LabId;
  title: string;
  description: string;
  Component: LabComponent;
}

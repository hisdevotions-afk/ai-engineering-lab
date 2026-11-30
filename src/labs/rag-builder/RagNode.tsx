import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { cn } from '@/ui';

export interface RagNodeData extends Record<string, unknown> {
  title: string;
  input: string;
  output: string;
  active: boolean;
  selected: boolean;
  /** a linha do nó corre da direita para a esquerda (serpentina) */
  reverse: boolean;
}
export type RagFlowNode = Node<RagNodeData, 'rag'>;

export function RagNode({ data }: NodeProps<RagFlowNode>) {
  return (
    <div
      className={cn(
        'w-44 rounded-lg border-2 bg-surface p-3 text-left shadow-card',
        data.selected ? 'border-accent' : 'border-border',
        !data.active && 'border-dashed opacity-60',
      )}
    >
      <Handle
        id="l-in"
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !bg-fg-muted !opacity-0"
      />
      <Handle
        id="r-in"
        type="target"
        position={Position.Right}
        className="!h-2 !w-2 !bg-fg-muted !opacity-0"
      />
      <Handle
        id="t-in"
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !bg-fg-muted !opacity-0"
      />
      <p className="mb-1 text-sm font-semibold">
        {data.title}
        {!data.active && (
          <span className="ml-1 text-xs font-normal text-fg-muted">(desligado)</span>
        )}
      </p>
      <p className="text-[11px] leading-snug text-fg-muted">
        <span className="font-semibold text-fg">Entrada:</span> {data.input}
      </p>
      <p className="text-[11px] leading-snug text-fg-muted">
        <span className="font-semibold text-fg">Saída:</span> {data.output}
      </p>
      <Handle
        id="r-out"
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !bg-fg-muted !opacity-0"
      />
      <Handle
        id="l-out"
        type="source"
        position={Position.Left}
        className="!h-2 !w-2 !bg-fg-muted !opacity-0"
      />
      <Handle
        id="b-out"
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !bg-fg-muted !opacity-0"
      />
    </div>
  );
}

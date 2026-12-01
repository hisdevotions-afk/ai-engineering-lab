import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  ScatterChart,
  Scissors,
  Search,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { LABS, LAB_LIST } from '@/labs/registry';
import type { LabId } from '@/engine/types';

const ICONS: Record<LabId, LucideIcon> = {
  embeddings: ScatterChart,
  'vector-search': Search,
  chunking: Scissors,
  'rag-builder': Workflow,
  'agents-eval': Bot,
};

export function LabsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Labs</h1>
      <p className="mt-1 max-w-[60ch] text-fg-muted">
        Ambientes visuais para mexer nas peças de um sistema de IA e ver o efeito na hora. O agente
        também usa estes labs como exercícios.
      </p>
      <ul className="mt-6 divide-y divide-border border-y border-border">
        {LAB_LIST.map((l) => {
          const Icon = ICONS[l.id];
          return (
            <li key={l.id}>
              <Link
                to={`/labs/${l.id}`}
                className="group -mx-3 flex items-center gap-4 rounded-md px-3 py-4 transition-colors duration-150 hover:bg-surface-2"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-md border border-border bg-surface text-fg-muted group-hover:text-fg">
                  <Icon aria-hidden size={20} strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{l.title}</span>
                  <span className="mt-0.5 block text-sm text-fg-muted">{l.description}</span>
                </span>
                <ArrowRight
                  aria-hidden
                  size={16}
                  className="shrink-0 text-fg-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-fg"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function LabPage() {
  const { labId } = useParams();
  const lab = LABS[labId as LabId];
  if (!lab) return <p>Lab não encontrado.</p>;
  const { Component } = lab;
  return (
    <div>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{lab.title}</h1>
      <Component />
    </div>
  );
}

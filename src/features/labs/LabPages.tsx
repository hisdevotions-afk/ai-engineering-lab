import { Link, useParams } from 'react-router-dom';
import { LABS, LAB_LIST } from '@/labs/registry';
import type { LabId } from '@/engine/types';

export function LabsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Labs</h1>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {LAB_LIST.map((l) => (
          <li key={l.id} className="rounded-lg border border-border bg-surface p-4">
            <Link to={`/labs/${l.id}`} className="font-semibold underline">
              {l.title}
            </Link>
            <p className="text-sm text-fg-muted">{l.description}</p>
          </li>
        ))}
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
      <h1 className="mb-4 text-2xl font-bold">{lab.title}</h1>
      <Component />
    </div>
  );
}

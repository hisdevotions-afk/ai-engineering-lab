import { useEffect, useRef, useState } from 'react';
import type { LabTask } from '@/engine/types';
import { LABS } from '@/labs/registry';
import { LabModeContext } from '@/ui/LabShell';
import { Callout } from './parts';

/** Renderiza o lab do registry e verifica a tarefa sobre o estado que ele expõe. */
export function LabHost({
  task,
  onOk,
  practice = false,
  completed = false,
}: {
  task: LabTask;
  onOk: () => void;
  /** na prática, o lab não se apresenta: reconhecer o conceito faz parte do exercício */
  practice?: boolean;
  completed?: boolean;
}) {
  const { Component } = LABS[task.labId];
  const [result, setResult] = useState<{ ok: boolean; hint?: string }>({ ok: false });
  const done = useRef(false);
  const onOkRef = useRef(onOk);
  useEffect(() => {
    onOkRef.current = onOk;
  });

  const handle = (state: unknown) => {
    let r: { ok: boolean; hint?: string };
    try {
      r = task.check(state);
    } catch {
      r = { ok: false, hint: 'Não consegui ler o estado do lab.' };
    }
    setResult(r);
    if (r.ok && !done.current) {
      done.current = true;
      onOkRef.current();
    }
  };

  return (
    <div className="space-y-3">
      <LabModeContext.Provider value={practice ? 'practice' : 'lesson'}>
        <div data-testid="lab-host">
          <Component task={task} onStateChange={handle} />
        </div>
      </LabModeContext.Provider>
      {result.ok || completed ? (
        <Callout tone="ok" title="Tarefa cumprida!">
          {completed ? 'A tarefa foi registrada nesta rodada.' : 'O lab está no estado esperado.'}
        </Callout>
      ) : (
        result.hint && <Callout tone="warn">{result.hint}</Callout>
      )}
    </div>
  );
}

// Tema fora do núcleo: oferece gerar uma trilha com o provedor de LLM, via servidor local.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { mergeOpenConcepts } from '@/content/registry';
import type { ConceptId } from '@/engine/types';
import { requestGenerate, useServerStatus } from '@/open/client';
import { btn, Callout } from './parts';

export function OpenPrompt({
  topic,
  onReady,
}: {
  topic: string;
  onReady: (goal: ConceptId) => void;
}) {
  const { status } = useServerStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const generate = async () => {
    setBusy(true);
    setError(undefined);
    const out = await requestGenerate(topic);
    if (!out.ok) {
      setBusy(false);
      return setError(out.message);
    }
    if (!mergeOpenConcepts(out.concepts)) {
      setBusy(false);
      return setError('A trilha gerada não se encaixou no curso atual. Tente gerar de novo.');
    }
    setBusy(false);
    onReady(out.goal as ConceptId);
  };

  if (status === undefined) return <p className="text-fg-muted">Verificando o servidor local…</p>;
  const lead = 'Esse tema ainda não faz parte do curso.';
  if (status === null)
    return (
      <p className="text-fg-muted">
        {lead} Para gerar uma trilha sobre ele, rode o app no seu computador com{' '}
        <code>npm start</code>. Ou escolha um dos temas abaixo.
      </p>
    );
  if (!status.llm.configured)
    return (
      <p className="text-fg-muted">
        {lead} Para gerar uma trilha sobre ele,{' '}
        <Link to="/config" className="underline">
          configure um modelo local, uma API ou o login do Codex
        </Link>{' '}
        em Configurações.
      </p>
    );
  return (
    <div className="mx-auto max-w-[56ch] space-y-2 text-left">
      <p className="text-center text-fg-muted">{lead}</p>
      <div className="flex justify-center">
        <button className={btn} onClick={generate} disabled={busy} aria-busy={busy}>
          {busy ? 'Gerando a trilha…' : `Gerar trilha sobre “${topic}” com IA`}
        </button>
      </div>
      <p className="text-center text-xs text-fg-muted" aria-live="polite">
        {busy
          ? 'O modelo confere se o tema é de engenharia, escreve a trilha e revisa o que escreveu. Leva de 2 a 4 minutos, ou mais pela sua assinatura.'
          : 'Isso faz de 3 a 6 chamadas ao seu provedor e gasta tokens. A trilha fica marcada como gerada por IA, sem revisão humana.'}
      </p>
      {error && (
        <Callout tone="warn" title="Não consegui gerar a trilha">
          {error}
        </Callout>
      )}
    </div>
  );
}

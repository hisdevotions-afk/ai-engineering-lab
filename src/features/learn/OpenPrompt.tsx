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
      return setError('A trilha gerada não fechou com o currículo atual. Tente gerar de novo.');
    }
    setBusy(false);
    onReady(out.goal as ConceptId);
  };

  if (status === undefined) return null;
  const lead = 'Esse tema ainda não está no núcleo do currículo.';
  if (status === null)
    return (
      <p className="text-fg-muted">
        {lead} Para gerar trilhas sobre temas livres, rode o app localmente (<code>npm start</code>
        ). Enquanto isso, escolha um dos temas abaixo.
      </p>
    );
  if (!status.llm.configured)
    return (
      <p className="text-fg-muted">
        {lead} Para gerar uma trilha sobre ele,{' '}
        <Link to="/config" className="underline">
          configure um provedor (API ou a sua assinatura Claude/ChatGPT)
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
          ? 'Checando o escopo, montando o conteúdo e revisando. Pode levar de 2 a 4 minutos, mais se usar a sua assinatura.'
          : 'Usa de 3 a 6 chamadas ao seu provedor (gasta tokens). O conteúdo é gerado por IA e fica marcado como não revisado.'}
      </p>
      {error && (
        <Callout tone="warn" title="Não consegui gerar a trilha">
          {error}
        </Callout>
      )}
    </div>
  );
}

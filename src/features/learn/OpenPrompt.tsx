// Tema fora do núcleo: gera uma trilha com o LLM, pelo servidor local ou direto do navegador.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CONCEPTS } from '@/content';
import { mergeOpenConcepts, registry } from '@/content/registry';
import type { ConceptId } from '@/engine/types';
import { complete, timeoutSignal, type LlmConfig } from '@/llm/adapter';
import { effectiveEngine } from '@/llm/engine';
import { requestGenerate, useServerStatus, type GenerateOutcome } from '@/open/client';
import { generateTopic } from '@/open/pipeline';
import { useSettings } from '@/store/settings';
import { btn, Callout } from './parts';

/** Mesmo pipeline do servidor, com o provedor do navegador: a trilha sai sem a API local. */
async function generateInBrowser(topic: string, llm: LlmConfig): Promise<GenerateOutcome> {
  try {
    const r = await generateTopic(topic, {
      complete: ({ system, prompt, maxTokens }) =>
        complete(llm, prompt, { system, maxTokens, signal: timeoutSignal(180_000) }),
      core: CONCEPTS,
      previous: [...registry.open()],
      model: llm.model,
    });
    return r.ok ? r : { ok: false, code: r.code, message: r.message };
  } catch (e) {
    return { ok: false, code: 'llm_error', message: (e as Error).message };
  }
}

export function OpenPrompt({
  topic,
  onReady,
}: {
  topic: string;
  onReady: (goal: ConceptId) => void;
}) {
  const { status } = useServerStatus();
  const llm = useSettings((s) => s.llm);
  const engine = useSettings((s) => s.engine);
  const viaServer = status?.llm.configured === true;
  const inBrowser = !viaServer && effectiveEngine(engine, llm) === 'api';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const generate = async () => {
    setBusy(true);
    setError(undefined);
    const out = viaServer ? await requestGenerate(topic) : await generateInBrowser(topic, llm);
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
  if (!viaServer && !inBrowser)
    return (
      <p className="text-fg-muted">
        {lead} Para gerar uma trilha sobre ele,{' '}
        <Link to="/config" className="underline">
          escolha um modelo em Configurações
        </Link>{' '}
        (Ollama, LM Studio ou uma API com chave).
        {status !== null && ' O login do Claude Code ou do Codex também serve.'}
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

import { useCallback, useEffect, useState } from 'react';

const reduced = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Linha do tempo de uma cena: etapas discretas com duração própria.
 * Com movimento reduzido não toca sozinha; o aluno avança etapa por etapa.
 */
export function useTimeline(durations: readonly number[]) {
  const last = durations.length - 1;
  const [stage, setStage] = useState(0);
  const [wantsPlay, setPlaying] = useState(() => !reduced());
  // no fim da linha do tempo a cena para sozinha (derivado, sem setState em efeito)
  const playing = wantsPlay && stage < last;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setStage((s) => s + 1), durations[stage]);
    return () => clearTimeout(t);
  }, [playing, stage, last, durations]);

  const go = useCallback(
    (s: number) => {
      setPlaying(false);
      setStage(Math.max(0, Math.min(last, s)));
    },
    [last],
  );

  return {
    stage,
    last,
    playing,
    toggle: () => {
      if (stage >= last) {
        setStage(0);
        setPlaying(true);
      } else setPlaying(!playing);
    },
    next: () => go(stage + 1),
    prev: () => go(stage - 1),
  };
}

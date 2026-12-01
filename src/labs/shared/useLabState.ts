import { useEffect, useRef } from 'react';

/** Chama onStateChange quando o estado observável muda (compara por JSON; ignora re-renders iguais). */
export function useEmitState<T>(state: T, onStateChange?: (s: unknown) => void): void {
  const last = useRef<string>('');
  useEffect(() => {
    const json = JSON.stringify(state);
    if (json === last.current) return;
    last.current = json;
    onStateChange?.(JSON.parse(json));
  }, [state, onStateChange]);
}

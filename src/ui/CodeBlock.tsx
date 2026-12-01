import { useState } from 'react';

export function CodeBlock({
  code,
  language = 'ts',
  label,
}: {
  code: string;
  language?: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard indisponível */
    }
  };
  return (
    <figure className="overflow-hidden rounded-md border border-border bg-surface-2">
      <figcaption className="flex items-center justify-between border-b border-border px-3 py-1 text-xs text-fg-muted">
        <span>{label ?? language}</span>
        <button
          type="button"
          onClick={copy}
          className="rounded px-2 py-0.5 hover:bg-surface"
          aria-live="polite"
        >
          {copied ? 'Copiado ✓' : 'Copiar'}
        </button>
      </figcaption>
      <pre
        tabIndex={0}
        className="overflow-x-auto p-3 font-mono text-sm leading-relaxed"
        aria-label={label ? `Código: ${label}` : 'Código'}
      >
        <code>{code}</code>
      </pre>
    </figure>
  );
}

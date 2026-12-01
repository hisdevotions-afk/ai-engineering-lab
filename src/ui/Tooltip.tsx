import { useId, useState, type ReactElement, cloneElement } from 'react';

/** Dica contextual: aparece ao passar o mouse ou focar, some com Esc. O filho recebe aria-describedby. */
export function Tooltip({
  text,
  children,
}: {
  text: string;
  children: ReactElement<{ 'aria-describedby'?: string }>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-64 -translate-x-1/2 rounded-md bg-fg px-2 py-1 text-xs text-bg shadow-card ${open ? 'block' : 'hidden'}`}
      >
        {text}
      </span>
    </span>
  );
}

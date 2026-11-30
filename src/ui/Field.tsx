import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';

const base =
  'w-full rounded-md border border-border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted';

export function TextField({
  label,
  hint,
  ...rest
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input id={id} className={base} aria-describedby={hint ? `${id}-h` : undefined} {...rest} />
      {hint && (
        <p id={`${id}-h`} className="mt-1 text-xs text-fg-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({
  label,
  hint,
  ...rest
}: { label: string; hint?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        className={`${base} min-h-24`}
        aria-describedby={hint ? `${id}-h` : undefined}
        {...rest}
      />
      {hint && (
        <p id={`${id}-h`} className="mt-1 text-xs text-fg-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Select({
  label,
  children,
  ...rest
}: { label: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <select id={id} className={base} {...rest}>
        {children}
      </select>
    </div>
  );
}

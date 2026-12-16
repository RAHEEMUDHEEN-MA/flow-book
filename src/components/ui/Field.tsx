import { useId, type InputHTMLAttributes, type ReactElement } from 'react';

export function Field({ label, error, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }): ReactElement {
  const id = useId();
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <input {...rest} id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
      {error && (
        <p className="ui-error" id={`${id}-error`}>
          ! {error}
        </p>
      )}
    </div>
  );
}

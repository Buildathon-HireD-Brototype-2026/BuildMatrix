import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
export type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; icon: ReactNode; action?: ReactNode; error?: string; hint?: string };
export function Field({ label, icon, action, error, hint, 'aria-describedby': describedBy, ...props }: FieldProps) {
  const id = useId();
  const description = [describedBy, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return <div className="field"><label htmlFor={id}>{label}</label><div className="input-wrap">
    <span className="input-icon" aria-hidden="true">{icon}</span><input {...props} id={id} aria-invalid={Boolean(error)} aria-describedby={description} />{action}
  </div>
    {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
    {error && <p className="field-error" id={`${id}-error`} role="alert">{error}</p>}
  </div>;
}

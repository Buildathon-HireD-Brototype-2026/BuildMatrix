import { useId, useRef, type InputHTMLAttributes, type ReactNode, type MouseEvent } from 'react';

export type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon: ReactNode;
  action?: ReactNode;
  error?: string;
  hint?: string;
};

export function Field({
  label,
  icon,
  action,
  error,
  hint,
  'aria-describedby': describedBy,
  type,
  onClick,
  ...props
}: FieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const description = [describedBy, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

  const isPicker = type === 'date' || type === 'time';

  const triggerPicker = () => {
    if (isPicker && inputRef.current) {
      try {
        inputRef.current.showPicker?.();
      } catch {
        inputRef.current.focus();
      }
    }
  };

  const handleWrapClick = (e: MouseEvent<HTMLDivElement>) => {
    if (isPicker && e.target !== inputRef.current) {
      triggerPicker();
    }
  };

  const handleInputClick = (e: MouseEvent<HTMLInputElement>) => {
    onClick?.(e);
    if (isPicker) {
      try {
        e.currentTarget.showPicker?.();
      } catch {}
    }
  };

  return (
    <div className="field">
      <label htmlFor={id} onClick={isPicker ? triggerPicker : undefined}>{label}</label>
      <div
        className={`input-wrap ${isPicker ? 'input-wrap--picker' : ''}`}
        onClick={handleWrapClick}
      >
        <span
          className="input-icon"
          aria-hidden="true"
          onClick={isPicker ? triggerPicker : undefined}
        >
          {icon}
        </span>
        <input
          {...props}
          ref={inputRef}
          type={type}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={description}
          onClick={handleInputClick}
        />
        {action}
      </div>
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

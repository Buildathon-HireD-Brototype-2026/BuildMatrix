import type { ButtonHTMLAttributes } from 'react';
import { LoaderCircle } from 'lucide-react';
export function Button({ children, busy, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return <button {...props} disabled={disabled || busy} aria-busy={busy} className="primary-button">
    {busy && <LoaderCircle size={18} className="spinner" aria-hidden="true" />}{children}
  </button>;
}

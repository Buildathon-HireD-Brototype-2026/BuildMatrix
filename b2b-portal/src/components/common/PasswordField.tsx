import { useState } from 'react';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { Field, type FieldProps } from '../ui/Field';

export function PasswordField({ label, ...props }: Omit<FieldProps, 'icon' | 'action' | 'type'>) {
  const [visible, setVisible] = useState(false);
  return <Field {...props} label={label} icon={<LockKeyhole size={18} />} type={visible ? 'text' : 'password'}
    action={<button type="button" className="icon-button" disabled={props.disabled} onClick={() => setVisible(!visible)} aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible}>
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>} />;
}

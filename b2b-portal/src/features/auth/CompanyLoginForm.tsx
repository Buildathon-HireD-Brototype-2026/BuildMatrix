import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import { Field } from '../../components/ui/Field';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { errorMessage } from '../../utils/errors';
import { PasswordField } from '../../components/common/PasswordField';
import { useZodForm } from '../../hooks/useZodForm';
import { loginSchema } from './auth.schema';

export function CompanyLoginForm() {
  const { login } = useAuth();
  const { values, errors, setField, validate } = useZodForm(loginSchema, { email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const credentials = validate(event.currentTarget);
    if (!credentials) return;
    setBusy(true);
    try { await login(credentials); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="auth-form" noValidate>
    {error && <div className="alert error" role="alert">{error}</div>}
    <Field label="Company email" icon={<Mail size={18} />} name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="company@gmail.com" value={values.email} onChange={e => setField('email', e.target.value)} error={errors.email} required disabled={busy} />
    <PasswordField label="Password" name="password" autoComplete="current-password" placeholder="Enter your password" value={values.password} onChange={e => setField('password', e.target.value)} error={errors.password} required disabled={busy} />
    <div className="form-links"><Link to="/forgot-password">Forgot password?</Link></div>
    <Button type="submit" busy={busy}>{busy ? 'Signing in…' : 'Sign in to Company Portal'}{!busy && <ArrowRight size={18} aria-hidden="true" />}</Button>
    <p className="form-note">Use the email and password registered with your company.</p>
  </form>;
}

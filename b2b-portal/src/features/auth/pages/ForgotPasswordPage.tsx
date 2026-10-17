import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { AuthLayout } from '../../../components/layout/AuthLayout';
import { Button } from '../../../components/common/Button';
import { Field } from '../../../components/ui/Field';
import { authService } from '../services/authApi';
import { errorMessage } from '../../../utils/errors';
import { useZodForm } from '../../../hooks/useZodForm';
import { forgotPasswordSchema } from '../auth.schema';

export function ForgotPasswordPage() {
  const [initialEmail] = useState(() => (typeof window !== 'undefined' ? sessionStorage.getItem('hired_recovery_email') || '' : ''));
  const { values, errors, setField, validate } = useZodForm(forgotPasswordSchema, { email: initialEmail });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const data = validate(event.currentTarget);
    if (!data) return;
    setBusy(true);
    try {
      await authService.forgotPassword(data.email);
      setField('email', data.email);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('hired_recovery_email', data.email);
        sessionStorage.setItem('hired_from_forgot_password', 'true');
        sessionStorage.setItem('hired_otp_resend_until', String(Date.now() + 60000));
      }
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={sent ? 'Check your inbox' : 'Forgot password?'}
      description={
        sent
          ? 'Your password reset request has been received.'
          : 'Enter your registered company email to request password reset instructions.'
      }
    >
      {sent ? (
        <>
          <div className="alert success" role="status">
            If an account exists for this email, you will receive an OTP or reset link.
          </div>
          <Link to="/reset-password" state={{ email: values.email, fromForgotPassword: true }} className="primary-button">
            Continue to reset password
          </Link>
          <button type="button" className="text-button" onClick={() => setSent(false)}>
            Request another email
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="auth-form" noValidate>
          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}
          <Field
            label="Company email"
            icon={<Mail size={18} />}
            type="email"
            name="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="company@gmail.com"
            value={values.email}
            onChange={(e) => setField('email', e.target.value)}
            error={errors.email}
            required
            disabled={busy}
          />
          <Button type="submit" busy={busy}>
            {busy ? 'Sending request…' : 'Send reset instructions'}
          </Button>
        </form>
      )}
      <Link to="/login" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to login
      </Link>
    </AuthLayout>
  );
}

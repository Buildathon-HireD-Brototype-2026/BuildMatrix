import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { AuthLayout } from '../../../components/layout/AuthLayout';
import { Button } from '../../../components/common/Button';
import { PasswordField } from '../../../components/common/PasswordField';
import { Field } from '../../../components/ui/Field';
import { useZodForm } from '../../../hooks/useZodForm';
import { resetPasswordSchema, type ResetPasswordValues } from '../auth.schema';
import { authService } from '../services/authApi';
import { errorMessage } from '../../../utils/errors';

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [initialValues] = useState<ResetPasswordValues>(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get('otp') || params.get('token') || '';
    const email =
      params.get('email') ||
      (typeof location.state?.email === 'string' ? location.state.email : '') ||
      (typeof window !== 'undefined' ? sessionStorage.getItem('hired_recovery_email') || '' : '');

    if (email && typeof window !== 'undefined') {
      sessionStorage.setItem('hired_recovery_email', email);
    }

    return {
      email,
      verificationMethod: 'otp',
      verificationCode: code,
      newPassword: '',
      confirmPassword: '',
    };
  });
  const { values, errors, setField, validate } = useZodForm(resetPasswordSchema, initialValues);
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');

  const isAllowed = Boolean(
    location.state?.fromForgotPassword ||
    (typeof window !== 'undefined' && sessionStorage.getItem('hired_from_forgot_password') === 'true')
  );

  useEffect(() => {
    // Only allow access through the Forgot password page
    if (!isAllowed || !values.email) {
      navigate('/forgot-password', { replace: true });
      return;
    }
    // Clean URL query parameters once captured into memory/session
    if (location.search) {
      navigate('/reset-password', { replace: true, state: { email: values.email, fromForgotPassword: true } });
    }
  }, [isAllowed, location.search, navigate, values.email]);

  if (!isAllowed || !values.email) {
    return null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const data = validate(event.currentTarget);
    if (!data) return;
    setBusy(true);
    try {
      await authService.resetPassword(data);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('hired_recovery_email');
        sessionStorage.removeItem('hired_from_forgot_password');
      }
      setField('verificationCode', '');
      setField('newPassword', '');
      setField('confirmPassword', '');
      setComplete(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={complete ? 'Password reset' : 'Reset password'}
      description={complete ? 'Your company password has been updated.' : 'Verify your email and choose a new password.'}
    >
      {complete ? (
        <>
          <div className="alert success" role="status">
            Your password has been reset successfully. Sign in with your new password.
          </div>
          <Link to="/login" replace className="primary-button">
            Sign in with new password
          </Link>
        </>
      ) : (
        <>
          <form onSubmit={submit} className="auth-form" noValidate>
            {error && (
              <div className="alert error" role="alert">
                {error}
              </div>
            )}
            <input type="hidden" name="email" value={values.email} />
            <Field
              label="Email OTP"
              icon={<KeyRound size={18} />}
              name="verificationCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              value={values.verificationCode}
              onChange={(e) => setField('verificationCode', e.target.value)}
              error={errors.verificationCode}
              placeholder="6-digit code"
              required
              disabled={busy}
            />
            <PasswordField
              label="New password"
              name="newPassword"
              autoComplete="new-password"
              value={values.newPassword}
              onChange={(e) => setField('newPassword', e.target.value)}
              error={errors.newPassword}
              placeholder="Create a new password"
              required
              disabled={busy}
            />
            <PasswordField
              label="Confirm password"
              name="confirmPassword"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={(e) => setField('confirmPassword', e.target.value)}
              error={errors.confirmPassword}
              placeholder="Re-enter your new password"
              required
              disabled={busy}
            />
            <Button type="submit" busy={busy}>
              {busy ? 'Resetting password…' : 'Reset password'}
            </Button>
          </form>
          <Link to="/forgot-password" className="back-link">
            Resend OTP
          </Link>
          <Link to="/login" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to login
          </Link>
        </>
      )}
    </AuthLayout>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail } from 'lucide-react';
import { AuthLayout } from '../../../components/layout/AuthLayout';
import { Button } from '../../../components/common/Button';
import { PasswordField } from '../../../components/common/PasswordField';
import { Field } from '../../../components/ui/Field';
import { useZodForm } from '../../../hooks/useZodForm';
import { resetPasswordSchema, type ResetPasswordValues } from '../auth.schema';
import { authService } from '../services/authApi';
import { errorMessage } from '../../../utils/errors';

function getResendCooldownRemaining(): number {
  if (typeof window === 'undefined') return 0;
  const raw = sessionStorage.getItem('hired_otp_resend_until');
  if (!raw) return 0;
  const diff = Math.ceil((Number(raw) - Date.now()) / 1000);
  return diff > 0 ? Math.min(diff, 60) : 0;
}

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [initialValues] = useState<ResetPasswordValues>(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get('otp')?.trim() || params.get('token')?.trim() || '';
    const email =
      params.get('email')?.trim() ||
      (typeof location.state?.email === 'string' ? location.state.email.trim() : '') ||
      (typeof window !== 'undefined' ? (sessionStorage.getItem('hired_recovery_email') || '').trim() : '');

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
  const [cooldown, setCooldown] = useState<number>(() => getResendCooldownRemaining());
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState('');

  const searchParams = new URLSearchParams(location.search);
  const urlEmail = searchParams.get('email')?.trim() || '';
  const urlCode = searchParams.get('otp')?.trim() || searchParams.get('token')?.trim() || '';

  const hasValidResetUrl = Boolean(
    (urlEmail && urlEmail.includes('@')) ||
    urlCode
  );

  const isFromForgotPassword = Boolean(
    location.state?.fromForgotPassword ||
    (typeof window !== 'undefined' && sessionStorage.getItem('hired_from_forgot_password') === 'true')
  );

  const isAllowed = Boolean(hasValidResetUrl || isFromForgotPassword);

  useEffect(() => {
    // Only allow access through a valid reset URL or the Forgot password flow
    if (!isAllowed) {
      navigate('/forgot-password', { replace: true });
      return;
    }

    if (typeof window !== 'undefined' && values.email) {
      sessionStorage.setItem('hired_recovery_email', values.email);
      sessionStorage.setItem('hired_from_forgot_password', 'true');
    }

    // Clean URL query parameters once captured into memory/session
    if (location.search) {
      navigate('/reset-password', { replace: true, state: { email: values.email, fromForgotPassword: true } });
    }
  }, [isAllowed, location.search, navigate, values.email]);

  useEffect(() => {
    if (cooldown <= 0) return;

    const interval = setInterval(() => {
      const remaining = getResendCooldownRemaining();
      setCooldown(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [cooldown]);

  if (!isAllowed) {
    return null;
  }

  async function handleResendOtp() {
    if (cooldown > 0 || resending || !values.email) return;
    setResending(true);
    setError('');
    setResendStatus('');
    try {
      await authService.forgotPassword(values.email);
      const resendUntil = Date.now() + 60000;
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('hired_otp_resend_until', String(resendUntil));
      }
      setCooldown(60);
      setResendStatus('If an account exists for this email, you will receive an OTP or reset link.');
      setField('verificationCode', '');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setResending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setResendStatus('');
    const data = validate(event.currentTarget);
    if (!data) return;
    setBusy(true);
    try {
      await authService.resetPassword(data);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('hired_recovery_email');
        sessionStorage.removeItem('hired_from_forgot_password');
        sessionStorage.removeItem('hired_otp_resend_until');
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
            {resendStatus && (
              <div className="alert success" role="status">
                {resendStatus}
              </div>
            )}
            {error && (
              <div className="alert error" role="alert">
                {error}
              </div>
            )}
            {values.email ? (
              <input type="hidden" name="email" value={values.email} />
            ) : (
              <Field
                label="Company email"
                icon={<Mail size={18} />}
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={values.email}
                onChange={(e) => setField('email', e.target.value)}
                error={errors.email}
                placeholder="company@gmail.com"
                required
                disabled={busy}
              />
            )}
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
          <button
            type="button"
            className="back-link resend-otp-btn"
            disabled={cooldown > 0 || resending}
            onClick={handleResendOtp}
            aria-disabled={cooldown > 0 || resending}
          >
            {resending
              ? 'Sending OTP…'
              : cooldown > 0
              ? `Resend OTP in ${cooldown}s`
              : 'Resend OTP'}
          </button>
          <Link to="/login" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to login
          </Link>
        </>
      )}
    </AuthLayout>
  );
}

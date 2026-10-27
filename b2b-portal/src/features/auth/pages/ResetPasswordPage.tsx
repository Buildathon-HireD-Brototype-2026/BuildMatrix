import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, KeyRound, Mail, ShieldCheck } from 'lucide-react';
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
  const [bypassDemoOtp, setBypassDemoOtp] = useState<string>(() => {
    return (
      (typeof location.state?.demoOtp === 'string' ? location.state.demoOtp.trim() : '') ||
      (typeof window !== 'undefined' ? (sessionStorage.getItem('hired_bypass_demo_otp') || '').trim() : '')
    );
  });
  const [initialValues] = useState<ResetPasswordValues>(() => {
    const params = new URLSearchParams(location.search);
    const demoOtpFromNav =
      (typeof location.state?.demoOtp === 'string' ? location.state.demoOtp.trim() : '') ||
      (typeof window !== 'undefined' ? (sessionStorage.getItem('hired_bypass_demo_otp') || '').trim() : '');
    const code = params.get('otp')?.trim() || params.get('token')?.trim() || demoOtpFromNav || '';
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
      const res = await authService.forgotPassword(values.email);
      const resendUntil = Date.now() + 60000;
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('hired_otp_resend_until', String(resendUntil));
      }
      setCooldown(60);
      setResendStatus('If an account exists for this email, you will receive an OTP or reset link.');
      if (res?.bypass && res?.demoOtp) {
        setBypassDemoOtp(res.demoOtp);
        setField('verificationCode', res.demoOtp);
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('hired_bypass_demo_otp', res.demoOtp);
        }
      } else {
        setField('verificationCode', '');
      }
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
        sessionStorage.removeItem('hired_bypass_demo_otp');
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

  const passwordCriteria = [
    { label: 'At least 8 characters', met: values.newPassword.length >= 8 },
    { label: 'At least one uppercase letter (A-Z)', met: /[A-Z]/.test(values.newPassword) },
    { label: 'At least one lowercase letter (a-z)', met: /[a-z]/.test(values.newPassword) },
    { label: 'At least one number (0-9)', met: /\d/.test(values.newPassword) },
    { label: 'At least one special character (!@#$%^&*)', met: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(values.newPassword) },
  ];
  const metCount = passwordCriteria.filter((c) => c.met).length;
  const strengthPercent = (metCount / passwordCriteria.length) * 100;
  const strengthLevel =
    metCount <= 1 ? 'Weak' : metCount <= 3 ? 'Fair' : metCount === 4 ? 'Good' : 'Strong';
  const strengthColor =
    metCount <= 1 ? '#ef4444' : metCount <= 3 ? '#f59e0b' : metCount === 4 ? '#3b82f6' : '#10b981';

  const passwordsMatch = Boolean(
    values.newPassword && values.confirmPassword && values.newPassword === values.confirmPassword,
  );
  const passwordsMismatch = Boolean(
    values.confirmPassword && values.newPassword && values.newPassword !== values.confirmPassword,
  );
  const otpValidFormat = Boolean(
    values.verificationCode && /^\d{6}$/.test(values.verificationCode.trim()),
  );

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
            {bypassDemoOtp && (
              <div
                className="bypass-assist-alert"
                style={{
                  marginBottom: '16px',
                  padding: '10px 14px',
                  background: '#ebf8ff',
                  border: '1px solid #bee3f8',
                  borderRadius: '8px',
                  fontSize: '13px',
                  color: '#2b6cb0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>Bypass Mode Active. Demo OTP: <strong>{bypassDemoOtp}</strong></span>
                {values.verificationCode !== bypassDemoOtp && (
                  <button
                    type="button"
                    onClick={() => setField('verificationCode', bypassDemoOtp)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#2b6cb0',
                      textDecoration: 'underline',
                      cursor: 'pointer',
                      fontWeight: 600,
                      padding: 0,
                    }}
                  >
                    Auto-fill
                  </button>
                )}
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
            {values.verificationCode && !errors.verificationCode && (
              <div style={{ marginTop: '-8px', marginBottom: '4px', fontSize: '12px' }}>
                {otpValidFormat ? (
                  <span style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
                    <Check size={14} /> 6-digit OTP code entered
                  </span>
                ) : (
                  <span style={{ color: 'var(--on-surface-variant, #94a3b8)' }}>
                    {values.verificationCode.replace(/\D/g, '').length} of 6 digits entered
                  </span>
                )}
              </div>
            )}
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
            {values.newPassword && (
              <div
                className="password-requirements-card"
                style={{
                  marginTop: '-8px',
                  marginBottom: '4px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'rgba(15, 23, 42, 0.45)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--on-surface, #e2e8f0)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <ShieldCheck size={14} style={{ color: strengthColor }} />
                    Password Strength: <span style={{ color: strengthColor }}>{strengthLevel}</span>
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--on-surface-variant, #94a3b8)' }}>
                    {metCount}/{passwordCriteria.length} criteria met
                  </span>
                </div>
                <div
                  style={{
                    height: '4px',
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.1)',
                    borderRadius: '2px',
                    overflow: 'hidden',
                    marginBottom: '8px',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${strengthPercent}%`,
                      background: strengthColor,
                      transition: 'width 0.25s ease, background 0.25s ease',
                    }}
                  />
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {passwordCriteria.map((item) => (
                    <li
                      key={item.label}
                      style={{
                        fontSize: '12px',
                        color: item.met ? '#10b981' : 'var(--on-surface-variant, #94a3b8)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'color 0.2s ease',
                      }}
                    >
                      {item.met ? (
                        <Check size={14} style={{ color: '#10b981', flexShrink: 0 }} />
                      ) : (
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '50%',
                            background: 'currentColor',
                            opacity: 0.6,
                            margin: '0 4px',
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
            {values.confirmPassword && !errors.confirmPassword && (
              <div style={{ marginTop: '-8px', marginBottom: '4px', fontSize: '12px' }}>
                {passwordsMatch ? (
                  <span style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
                    <Check size={14} /> Passwords match
                  </span>
                ) : passwordsMismatch ? (
                  <span style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    Passwords do not match
                  </span>
                ) : null}
              </div>
            )}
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
          <p
            style={{
              fontSize: '12px',
              color: 'var(--on-surface-variant, #94a3b8)',
              textAlign: 'center',
              margin: '2px 0 12px',
            }}
          >
            Resend cooldown is 1 minute. OTP is valid for 10 minutes.
          </p>
          <Link to="/login" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to login
          </Link>
        </>
      )}
    </AuthLayout>
  );
}

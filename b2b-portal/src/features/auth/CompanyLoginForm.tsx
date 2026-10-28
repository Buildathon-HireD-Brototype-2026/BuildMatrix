import { useState, useEffect, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import { Field } from '../../components/ui/Field';
import { Button } from '../../components/common/Button';
import { useAuth } from './hooks/useAuth';
import { authApi } from './services/authApi';
import { errorMessage } from '../../utils/errors';
import { PasswordField } from '../../components/common/PasswordField';
import { useZodForm } from '../../hooks/useZodForm';
import { loginSchema } from './auth.schema';

export function CompanyLoginForm() {
  const { login } = useAuth();
  const { values, errors, setField, validate } = useZodForm(loginSchema, { email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [isBypassMode, setIsBypassMode] = useState(false);

  useEffect(() => {
    let mounted = true;

    // Fast initial check: local vite environment bypass flags
    const isEnvBypass =
      import.meta.env.VITE_AUTH_BYPASS_MODE === 'true' ||
      import.meta.env.VITE_BYPASS_MODE === 'true' ||
      (import.meta.env.DEV && import.meta.env.VITE_AUTH_STRICT_MODE !== 'true');

    if (isEnvBypass) {
      setIsBypassMode(true);
    }

    authApi
      .getAuthSettings()
      .then((settings) => {
        if (mounted) {
          const isBypass =
            settings.otpVerificationEnabled === false ||
            settings.bypassMode === true ||
            settings.bypass === true;

          if (settings.strictMode === true && settings.otpVerificationEnabled === true) {
            setIsBypassMode(false);
          } else {
            setIsBypassMode(Boolean(isBypass || isEnvBypass));
          }
        }
      })
      .catch(() => {
        if (mounted) {
          setIsBypassMode(Boolean(isEnvBypass));
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const credentials = validate(event.currentTarget);
    if (!credentials) return;
    credentials.email = credentials.email.trim();
    setBusy(true);
    try {
      await login(credentials);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const fillDemo = (email: string) => {
    setField('email', email);
    setField('password', 'Password123');
    setError('');
  };

  return (
    <form onSubmit={submit} className="auth-form" noValidate>
      {error && <div className="alert error" role="alert">{error}</div>}
      <Field
        label="Company email"
        icon={<Mail size={18} />}
        name="email"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="name@company.com"
        value={values.email}
        onChange={(e) => {
          setField('email', e.target.value);
          if (error) setError('');
        }}
        onFocus={() => {
          if (error) setError('');
        }}
        error={errors.email}
        required
        disabled={busy}
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={values.password}
        onChange={(e) => {
          setField('password', e.target.value);
          if (error) setError('');
        }}
        onFocus={() => {
          if (error) setError('');
        }}
        error={errors.password}
        required
        disabled={busy}
      />
      <div className="form-links">
        <Link to="/forgot-password">Forgot password?</Link>
      </div>
      <Button type="submit" busy={busy} aria-label={busy ? 'Signing in…' : 'Sign in to Company Portal'}>
        {busy ? 'Signing in…' : 'Sign In'}
        {!busy && <ArrowRight size={17} aria-hidden="true" />}
      </Button>

      {isBypassMode && (
        <div className="demo-pills-wrap">
          <span className="demo-pills-label">Quick Demo:</span>
          <div className="demo-pills-list">
            <button
              type="button"
              onClick={() => fillDemo('partner@apexlogistics.com')}
              className="demo-pill"
              title="Autofill Apex Logistics credentials"
            >
              Apex Logistics
            </button>
            <button
              type="button"
              onClick={() => fillDemo('partner@starimports.com')}
              className="demo-pill"
              title="Autofill Star Imports credentials"
            >
              Star Imports
            </button>
          </div>
        </div>
      )}
    </form>
  );
}


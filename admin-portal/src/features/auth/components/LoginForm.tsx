import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Input } from '../../../components/common/Input';
import { Button } from '../../../components/common/Button';
import { adminLoginSchema } from '../validation/auth.schema';
import { authApi } from '../services/authApi';

export interface LoginFormProps {
  onSuccess?: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onSuccess }) => {
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  const [isBypassMode, setIsBypassMode] = useState(false);

  useEffect(() => {
    let mounted = true;
    authApi
      .getPublicAuthSettings()
      .then((settings) => {
        if (mounted) {
          setIsBypassMode(settings.bypassMode === true);
        }
      })
      .catch(() => {
        if (mounted) setIsBypassMode(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Clear general error when user interacts with inputs
  const clearAuthError = () => {
    if (generalError) {
      setGeneralError(null);
    }
  };

  // Handle countdown timer when rate-limited
  useEffect(() => {
    if (retryCountdown === null || retryCountdown <= 0) {
      if (retryCountdown === 0) {
        setIsRateLimited(false);
        setRetryCountdown(null);
        setGeneralError('Cooldown ended. You may now attempt to sign in.');
      }
      return;
    }

    const timer = setInterval(() => {
      setRetryCountdown((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [retryCountdown]);

  const validateForm = (): boolean => {
    const result = adminLoginSchema.safeParse({ email, password });

    if (!result.success) {
      const formattedErrors: { email?: string; password?: string } = {};
      result.error.issues.forEach((issue) => {
        const fieldName = issue.path[0] as 'email' | 'password';
        if (fieldName && !formattedErrors[fieldName]) {
          formattedErrors[fieldName] = issue.message;
        }
      });
      setFieldErrors(formattedErrors);
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (retryCountdown !== null && retryCountdown > 0) {
      return;
    }

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authApi.login({ email: email.trim(), password });
      sessionStorage.setItem('show_login_toast', 'true');
      setSession(response);
      onSuccess?.();
    } catch (err: unknown) {
      console.error('[Admin Login Error]:', err);
      const isRateLimit =
        (err as any)?.isRateLimited ||
        (err as any)?.status === 429 ||
        (err instanceof Error &&
          (err.message.toLowerCase().includes('too many') ||
            err.message.toLowerCase().includes('rate limit') ||
            err.message.includes('ThrottlerException')));

      if (isRateLimit) {
        setIsRateLimited(true);
        setRetryCountdown(60);
        setGeneralError('Too many attempts. For security reasons, please wait a minute before trying again.');
      } else if (err instanceof Error) {
        setIsRateLimited(false);
        setGeneralError(err.message);
      } else {
        setIsRateLimited(false);
        setGeneralError('Authentication failed. Please verify your admin credentials.');
      }
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 sm:gap-5 w-full" noValidate>
      {generalError && (
        <div
          role="alert"
          aria-live="polite"
          className={`p-3.5 rounded-xl border text-sm font-medium flex items-center gap-2.5 shadow-sm transition-all duration-200 ${
            isRateLimited
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
              : 'bg-red-500/15 border-red-500/40 text-red-600 dark:text-red-400'
          }`}
        >
          {isRateLimited ? (
            <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0">
              schedule
            </span>
          ) : (
            <svg
              className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          )}
          <span className="leading-snug text-sm font-medium">
            {isRateLimited && retryCountdown !== null && retryCountdown > 0
              ? `Rate limit active. Please wait ${retryCountdown}s before attempting again.`
              : generalError}
          </span>
        </div>
      )}

      <Input
        label="Admin Email"
        type="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
          clearAuthError();
        }}
        onFocus={clearAuthError}
        error={fieldErrors.email}
        placeholder="admin@hired.internal"
        leftIcon={<span className="material-symbols-outlined text-[18px]">mail</span>}
        required
      />

      <Input
        label="Password"
        type={showPassword ? 'text' : 'password'}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
          clearAuthError();
        }}
        onFocus={clearAuthError}
        error={fieldErrors.password}
        placeholder="••••••••••••"
        leftIcon={<span className="material-symbols-outlined text-[18px]">lock</span>}
        rightIcon={
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="hover:text-on-surface transition-colors cursor-pointer flex items-center justify-center p-0.5"
          >
            <span className="material-symbols-outlined text-[18px]">
              {showPassword ? 'visibility_off' : 'visibility'}
            </span>
          </button>
        }
        required
      />

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isSubmitting}
        disabled={isSubmitting || (retryCountdown !== null && retryCountdown > 0)}
        className="w-full mt-1"
      >
        {retryCountdown !== null && retryCountdown > 0
          ? `Wait (${retryCountdown}s)`
          : 'Sign in to Command Center'}
      </Button>

      {/* Quick Demo Credentials Autofill - only visible in Bypass Mode, hidden in Strict Mode */}
      {isBypassMode && (
        <button
          type="button"
          disabled={retryCountdown !== null && retryCountdown > 0}
          onClick={() => {
            setEmail('admin1@hired.com');
            setPassword('password123');
            setFieldErrors({});
            setGeneralError(null);
          }}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed border-primary/35 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-medium transition-all duration-150 cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-[16px]">bolt</span>
          <span>Fill Demo Credentials (admin1@hired.com)</span>
        </button>
      )}
    </form>
  );
};

export const AdminLoginForm = LoginForm;
export type AdminLoginFormProps = LoginFormProps;

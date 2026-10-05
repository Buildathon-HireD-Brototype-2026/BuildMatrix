import React, { useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { Input } from '../../../components/common/Input';
import { Button } from '../../../components/common/Button';

export interface AdminLoginFormProps {
  onSuccess?: () => void;
}

export const AdminLoginForm: React.FC<AdminLoginFormProps> = ({ onSuccess }) => {
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please enter your admin email.');
      return;
    }

    try {
      await login({ email, password });
      onSuccess?.();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to authenticate. Please check your credentials.');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 sm:gap-5 w-full">
      {error && (
        <div className="p-3 rounded-xl bg-error-container text-on-error-container border border-error/30 text-xs font-medium">
          {error}
        </div>
      )}

      <Input
        label="Admin Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="elena.vance@hired.internal"
        leftIcon={<span className="material-symbols-outlined text-[18px]">mail</span>}
        required
      />

      <Input
        label="Password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••••••"
        leftIcon={<span className="material-symbols-outlined text-[18px]">lock</span>}
        required
      />

      <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1 flex-wrap gap-2">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            className="w-4 h-4 rounded bg-surface-container-high border-border text-primary focus:ring-primary"
            defaultChecked
          />
          <span>Remember this device</span>
        </label>
        <a href="#forgot" className="text-primary hover:underline">
          Forgot credentials?
        </a>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        isLoading={isLoading}
        className="w-full mt-2"
      >
        Sign in to Command Center
      </Button>
    </form>
  );
};

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import { ROUTES, APP_CONFIG } from '../../../app/config';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();

  const handleLoginSuccess = () => {
    navigate(ROUTES.ADMIN.DASHBOARD, { state: { loginSuccess: true }, replace: true });
  };

  return (
    <div className="min-h-screen w-full bg-background flex flex-col justify-center items-center px-4 py-8 sm:py-12 relative overflow-y-auto">
      {/* Subtle background ambient glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-tertiary/10 rounded-full blur-3xl pointer-events-none" />

      {/* Login Card */}
      <div className="w-full max-w-md bg-surface-container rounded-2xl p-6 sm:p-8 shadow-2xl border border-border flex flex-col gap-6 z-10 my-auto">
        {/* Header */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white font-bold text-base shadow-md">
              H
            </div>
            <span className="font-headline-sm text-xl font-bold tracking-tight text-on-surface">
              {APP_CONFIG.name}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-[11px] tracking-wider uppercase font-semibold">
              OPS
            </span>
          </div>
          <h1 className="font-headline-lg text-xl sm:text-2xl font-bold text-on-surface mt-2">
            Admin Command Center
          </h1>
          <p className="font-body-sm text-xs sm:text-body-sm text-on-surface-variant">
            Enter your authorized administrator credentials
          </p>
        </div>

        {/* Login Form */}
        <LoginForm onSuccess={handleLoginSuccess} />

        {/* Footer Note */}
        <div className="pt-4 border-t border-border text-center">
          <p className="font-label-sm text-xs text-outline">
            HireD Enterprise Operations Console • Protected System
          </p>
        </div>
      </div>
    </div>
  );
};

export const AdminLoginPage = LoginPage;

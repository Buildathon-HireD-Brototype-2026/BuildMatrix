import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import { ROUTES } from '../../../app/config';
import { HireDLogo } from '../../../assets/logo/HireDLogo';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();

  const handleLoginSuccess = () => {
    navigate(ROUTES.ADMIN.DASHBOARD, { state: { loginSuccess: true }, replace: true });
  };

  return (
    <div className="min-h-screen w-full bg-background flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Background ambient glowing mesh */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/15 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -right-32 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
      </div>

      {/* Main Login Container */}
      <div className="w-full max-w-md bg-surface-container/90 dark:bg-surface-container-high/90 backdrop-blur-2xl rounded-3xl p-6 sm:p-8 shadow-2xl border border-border flex flex-col gap-6 z-10 my-auto animate-modal-in">
        {/* Brand & Header */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="p-2 rounded-2xl bg-surface-container-low border border-border/80 shadow-xs mb-1">
            <HireDLogo size="lg" showBadge={false} />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[11px] font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
            Operations Command Center
          </div>

          <h1 className="font-headline-lg text-xl sm:text-2xl font-bold text-on-surface">
            Admin Authentication
          </h1>
          <p className="font-body-sm text-xs sm:text-body-sm text-on-surface-variant max-w-xs">
            Sign in with authorized administrator credentials to manage dispatches, partners, and financials.
          </p>
        </div>

        {/* Form */}
        <LoginForm onSuccess={handleLoginSuccess} />

        {/* Feature Badges Footer */}
        <div className="pt-4 border-t border-border flex flex-col items-center gap-3 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] text-outline font-medium">
            <span className="px-2 py-0.5 rounded-md bg-surface-container-low border border-border">
              Fleet Radar
            </span>
            <span className="px-2 py-0.5 rounded-md bg-surface-container-low border border-border">
              KYC Audits
            </span>
            <span className="px-2 py-0.5 rounded-md bg-surface-container-low border border-border">
              Tax Invoices
            </span>
            <span className="px-2 py-0.5 rounded-md bg-surface-container-low border border-border">
              Driver Payroll
            </span>
          </div>

          <p className="font-label-sm text-[11px] text-outline">
            HireD Enterprise Operations Platform • Protected Environment
          </p>
        </div>
      </div>
    </div>
  );
};

export const AdminLoginPage = LoginPage;

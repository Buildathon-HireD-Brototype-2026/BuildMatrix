import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { settingsService } from '../services/settings.service';
import { useQueryClient } from '@tanstack/react-query';
import { useAdminSettings, useAdminSmsSettings, ADMIN_QUERY_KEYS } from '../../../hooks/queries/useAdminQueries';
import {
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Save,
  RefreshCw,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Server,
  Radio,
  MessageSquare,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: settingsData, isLoading: isSettingsLoading, refetch: refetchSettings } = useAdminSettings();
  const { data: smsData, isLoading: isSmsLoading, refetch: refetchSms } = useAdminSmsSettings();
  const loading = isSettingsLoading || isSmsLoading;

  const [saving, setSaving] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Driver Auth Settings
  const [otpVerificationEnabled, setOtpVerificationEnabled] = useState<boolean>(true);
  const [demoOtp, setDemoOtp] = useState<string>('123456');

  // SMS Gateway Settings
  const [smsProvider, setSmsProvider] = useState<'whatsapp' | 'fast2sms' | 'twilio' | 'console'>('whatsapp');
  const [forceLiveSms, setForceLiveSms] = useState<boolean>(true);

  // Sync server settings into state
  useEffect(() => {
    if (settingsData && settingsData.data) {
      const d = settingsData.data;
      const isEnabled =
        d.driver_signup_otp_verification_enabled !== undefined
          ? d.driver_signup_otp_verification_enabled
          : d.driverAuth?.otpVerificationEnabled !== undefined
          ? d.driverAuth.otpVerificationEnabled
          : true;
      const code =
        d.driver_signup_demo_otp ||
        d.driverAuth?.demoOtp ||
        '123456';

      setOtpVerificationEnabled(Boolean(isEnabled));
      setDemoOtp(String(code));
      setLastUpdated(d.updated_at || null);
    }
  }, [settingsData]);

  useEffect(() => {
    if (smsData && smsData.data) {
      const s = smsData.data;
      setSmsProvider((s.provider as any) || 'fast2sms');
      setForceLiveSms(s.forceLiveSms !== undefined ? s.forceLiveSms : true);
    }
  }, [smsData]);

  const fetchSettings = () => {
    refetchSettings();
    refetchSms();
  };

  const handleSave = async () => {
    if (!otpVerificationEnabled && (!demoOtp.trim() || demoOtp.trim().length < 4)) {
      setNotification({
        type: 'error',
        message: 'Please provide a valid demo OTP code (at least 4 digits).',
      });
      return;
    }

    try {
      setSaving(true);
      setNotification(null);

      // 1. Update Driver Auth Settings
      await settingsService.updateDriverAuthSettings({
        otpVerificationEnabled,
        demoOtp: demoOtp.trim(),
      });

      // 2. Update SMS Gateway Settings (Operational toggles only; credentials stay in .env/Infisical)
      await settingsService.updateSmsGatewaySettings({
        provider: smsProvider,
        forceLiveSms,
      });

      setLastUpdated(new Date().toISOString());
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.settings });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.smsSettings });
      setNotification({
        type: 'success',
        message: 'Platform and SMS gateway settings saved successfully. Changes are now active.',
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to update system settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
              System Settings
            </h1>
            <Badge variant="primary">Platform Config</Badge>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-1">
            Configure global authentication behavior, driver verification modes, and SMS gateway dispatch rules.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchSettings}
            disabled={loading || saving}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Save className="w-4 h-4" />}
            onClick={handleSave}
            isLoading={saving}
            disabled={loading}
          >
            Save Changes
          </Button>
        </div>
      </div>

      {/* Notification Toast/Banner */}
      {notification && (
        <div
          className={`flex items-start gap-3 p-4 rounded-xl border text-sm transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          )}
          <div className="flex-1">
            <p className="font-semibold">
              {notification.type === 'success' ? 'Settings Updated' : 'Action Failed'}
            </p>
            <p className="text-xs sm:text-sm mt-0.5 opacity-90">{notification.message}</p>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs font-medium hover:underline opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <RefreshCw className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Settings Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Card 1: Driver Mobile Signup OTP Settings */}
            <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
              <div className="p-6 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-on-surface">
                      Driver Mobile Signup OTP Verification
                    </h2>
                    <p className="text-xs sm:text-sm text-on-surface-variant">
                      Control phone number verification requirements for driver onboarding
                    </p>
                  </div>
                </div>

                <Badge variant={otpVerificationEnabled ? 'success' : 'warning'}>
                  {otpVerificationEnabled ? 'Strict Mode (Active)' : 'Bypass Mode (Active)'}
                </Badge>
              </div>

              <div className="p-6 space-y-6">
                {/* Mode Selector Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface-container border border-border/70">
                  <div className="space-y-1 pr-4">
                    <span className="font-semibold text-sm sm:text-base text-on-surface">
                      Require OTP Verification for Driver Signup
                    </span>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      When enabled (Strict Mode), driver candidates must verify their phone number via a 6-digit SMS code before completing registration.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={otpVerificationEnabled}
                    onClick={() => setOtpVerificationEnabled((prev) => !prev)}
                    className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      otpVerificationEnabled ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        otpVerificationEnabled ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Mode Explanations */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Strict Mode Box */}
                  <div
                    className={`p-4 rounded-xl border transition-all ${
                      otpVerificationEnabled
                        ? 'bg-emerald-500/5 border-emerald-500/40 ring-1 ring-emerald-500/20'
                        : 'bg-surface-container/50 border-border opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      <span className="font-bold text-sm text-on-surface">
                        Strict Mode (Recommended)
                      </span>
                    </div>
                    <ul className="text-xs text-on-surface-variant space-y-1.5 list-disc list-inside">
                      <li>Driver enters phone number in mobile app</li>
                      <li>Backend dispatches a dynamic 6-digit OTP code</li>
                      <li>Driver must type code within 10 minutes to register</li>
                      <li>Prevents fake accounts and fraudulent phone entries</li>
                    </ul>
                  </div>

                  {/* Bypass / Demo Mode Box */}
                  <div
                    className={`p-4 rounded-xl border transition-all ${
                      !otpVerificationEnabled
                        ? 'bg-amber-500/5 border-amber-500/40 ring-1 ring-amber-500/20'
                        : 'bg-surface-container/50 border-border opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                      <span className="font-bold text-sm text-on-surface">
                        Bypass / Development Mode
                      </span>
                    </div>
                    <ul className="text-xs text-on-surface-variant space-y-1.5 list-disc list-inside">
                      <li>Allows instant onboarding without SMS carrier dependency</li>
                      <li>Accepts the configured demo code below</li>
                      <li>Essential for App Store review and QA automated testing</li>
                      <li>Bypasses carrier delivery rate limits</li>
                    </ul>
                  </div>
                </div>

                {/* Demo OTP Configuration */}
                <div
                  className={`p-4 rounded-xl border transition-all ${
                    !otpVerificationEnabled
                      ? 'bg-amber-500/10 border-amber-500/30'
                      : 'bg-surface-container border-border/70 opacity-60 pointer-events-none'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-surface border border-border text-on-surface mt-0.5">
                      <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-semibold text-on-surface">
                          Configured Demo / Bypass OTP Code
                        </label>
                        {!otpVerificationEnabled && (
                          <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                            Currently Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        When Bypass Mode is active, driver registration and forgot password will accept this exact code.
                      </p>

                      <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
                        <input
                          type="text"
                          value={demoOtp}
                          onChange={(e) => setDemoOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                          maxLength={8}
                          disabled={otpVerificationEnabled}
                          placeholder="123456"
                          className="w-full sm:w-48 px-3.5 py-2 rounded-xl bg-surface border border-border text-on-surface font-mono font-bold text-center tracking-widest text-base focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        />
                        <span className="text-xs text-on-surface-variant">
                          Default is <code className="px-1.5 py-0.5 bg-surface-container rounded border border-border font-bold">123456</code>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 2: SMS Gateway & Dispatch Configuration */}
            <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
              <div className="p-6 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-on-surface">
                      SMS Gateway Dispatch Configuration
                    </h2>
                    <p className="text-xs sm:text-sm text-on-surface-variant">
                      Configure real-world SMS OTP delivery to driver mobile numbers
                    </p>
                  </div>
                </div>

                <Badge
                  variant={
                    smsProvider === 'whatsapp'
                      ? 'success'
                      : smsProvider === 'fast2sms'
                      ? 'success'
                      : smsProvider === 'twilio'
                      ? 'primary'
                      : 'neutral'
                  }
                >
                  {smsProvider === 'whatsapp'
                    ? 'WhatsApp (Active)'
                    : smsProvider === 'fast2sms'
                    ? 'Fast2SMS (Active)'
                    : smsProvider === 'twilio'
                    ? 'Twilio'
                    : 'Console Mode'}
                </Badge>
              </div>

              <div className="p-6 space-y-6">
                {/* Provider Selection */}
                <div>
                  <label className="block text-sm font-semibold text-on-surface mb-2">
                    Active SMS / OTP Gateway Provider
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* WhatsApp Option */}
                    <div
                      onClick={() => setSmsProvider('whatsapp')}
                      className={`cursor-pointer p-4 rounded-xl border transition-all ${
                        smsProvider === 'whatsapp'
                          ? 'bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-500/20'
                          : 'bg-surface-container border-border hover:border-border/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-on-surface">WhatsApp OTP</span>
                        <Radio className={`w-4 h-4 ${smsProvider === 'whatsapp' ? 'text-emerald-500' : 'text-on-surface-variant'}`} />
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1.5">
                        Meta Cloud API. 1,000 free chats/month. No DLT/KYC fees.
                      </p>
                    </div>

                    {/* Fast2SMS Option */}
                    <div
                      onClick={() => setSmsProvider('fast2sms')}
                      className={`cursor-pointer p-4 rounded-xl border transition-all ${
                        smsProvider === 'fast2sms'
                          ? 'bg-primary/5 border-primary ring-2 ring-primary/20'
                          : 'bg-surface-container border-border hover:border-border/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-on-surface">Fast2SMS</span>
                        <Radio className={`w-4 h-4 ${smsProvider === 'fast2sms' ? 'text-primary' : 'text-on-surface-variant'}`} />
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1.5">
                        Free ₹50 signup credits. Indian (+91) numbers.
                      </p>
                    </div>

                    {/* Twilio Option */}
                    <div
                      onClick={() => setSmsProvider('twilio')}
                      className={`cursor-pointer p-4 rounded-xl border transition-all ${
                        smsProvider === 'twilio'
                          ? 'bg-primary/5 border-primary ring-2 ring-primary/20'
                          : 'bg-surface-container border-border hover:border-border/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-on-surface">Twilio</span>
                        <Radio className={`w-4 h-4 ${smsProvider === 'twilio' ? 'text-primary' : 'text-on-surface-variant'}`} />
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1.5">
                        Global delivery. Free $15 trial on signup.
                      </p>
                    </div>

                    {/* Console Fallback Option */}
                    <div
                      onClick={() => setSmsProvider('console')}
                      className={`cursor-pointer p-4 rounded-xl border transition-all ${
                        smsProvider === 'console'
                          ? 'bg-primary/5 border-primary ring-2 ring-primary/20'
                          : 'bg-surface-container border-border hover:border-border/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-on-surface">Terminal Only</span>
                        <Radio className={`w-4 h-4 ${smsProvider === 'console' ? 'text-primary' : 'text-on-surface-variant'}`} />
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1.5">
                        Logs OTP to console. No real dispatch.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Force Real SMS in Development Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface-container border border-border/70">
                  <div className="space-y-1 pr-4">
                    <span className="font-semibold text-sm sm:text-base text-on-surface">
                      Send Real SMS in Development Mode
                    </span>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      When enabled, OTPs are dispatched to the actual driver phone via Fast2SMS even while running locally, bypassing terminal-only logging.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={forceLiveSms}
                    onClick={() => setForceLiveSms((prev) => !prev)}
                    className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      forceLiveSms ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        forceLiveSms ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Secure Infrastructure Credentials Note */}
                <div className="p-4 rounded-xl bg-surface-container border border-border flex items-start gap-3.5">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-sm text-on-surface">
                        Secure Infrastructure Credentials
                      </h4>
                      <Badge variant="success">Environment Injected</Badge>
                    </div>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      Gateway authorization keys (such as <code className="px-1.5 py-0.5 bg-surface rounded border border-border font-mono font-bold text-[11px]">WHATSAPP_ACCESS_TOKEN</code>, <code className="px-1.5 py-0.5 bg-surface rounded border border-border font-mono font-bold text-[11px]">WHATSAPP_PHONE_NUMBER_ID</code>, and Twilio secrets) are managed securely through server environment variables (<code className="px-1.5 py-0.5 bg-surface rounded border border-border font-mono font-bold text-[11px]">backend/.env</code> / Infisical). They are never stored in the database or exposed via the browser.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card Footer */}
              <div className="px-6 py-3.5 bg-surface-container-low border-t border-border flex items-center justify-between text-xs text-on-surface-variant">
                <span>
                  {lastUpdated
                    ? `Last updated: ${new Date(lastUpdated).toLocaleString()}`
                    : 'System defaults in effect'}
                </span>
              </div>
            </div>
          </div>

          {/* Side Info Cards */}
          <div className="space-y-6">
            <div className="bg-surface rounded-2xl border border-border shadow-xs p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-surface-container text-on-surface">
                  <Server className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-on-surface">Runtime Information</h3>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-on-surface-variant">Environment</span>
                  <span className="font-semibold text-on-surface">Development / Staging</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-on-surface-variant">Driver Auth Mode</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {otpVerificationEnabled ? 'Strict Mode (SMS Required)' : 'Bypass Mode (Demo OTP)'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-on-surface-variant">Active Gateway</span>
                  <span className="font-semibold text-on-surface uppercase">
                    {smsProvider}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-on-surface-variant">Dev Live SMS</span>
                  <span className={`font-semibold ${forceLiveSms ? 'text-emerald-600' : 'text-amber-500'}`}>
                    {forceLiveSms ? 'Enabled (Real Handset)' : 'Console Only'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-on-surface-variant">Persistence Layer</span>
                  <span className="font-semibold text-on-surface">PostgreSQL System Settings</span>
                </div>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-border shadow-xs p-6 space-y-3">
              <h3 className="text-sm font-bold text-on-surface">WhatsApp OTP Delivery</h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                WhatsApp OTP delivers instantaneous 6-digit codes to driver handsets via Meta Cloud API. Over 95% of smartphone users in India use WhatsApp daily, completely bypassing TRAI telecom DLT registration and paperwork.
              </p>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { Badge } from '../../../components/common/Badge';
import { settingsService } from '../services/settings.service';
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
  Info,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [otpVerificationEnabled, setOtpVerificationEnabled] = useState<boolean>(true);
  const [demoOtp, setDemoOtp] = useState<string>('123456');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setNotification(null);
      const res = await settingsService.getSettings();
      if (res && res.data) {
        const d = res.data;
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
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to load system settings from server.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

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
      const res = await settingsService.updateDriverAuthSettings({
        otpVerificationEnabled,
        demoOtp: demoOtp.trim(),
      });

      if (res && res.data) {
        const d = res.data;
        const isEnabled =
          d.driver_signup_otp_verification_enabled !== undefined
            ? d.driver_signup_otp_verification_enabled
            : d.otpVerificationEnabled !== undefined
            ? d.otpVerificationEnabled
            : otpVerificationEnabled;
        const code =
          d.driver_signup_demo_otp ||
          d.demoOtp ||
          demoOtp.trim();

        setOtpVerificationEnabled(Boolean(isEnabled));
        setDemoOtp(String(code));
        setLastUpdated(d.updated_at || new Date().toISOString());
        setNotification({
          type: 'success',
          message:
            res.message ||
            'Driver authentication settings updated successfully. Changes are now active.',
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to update driver authentication settings.',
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
            Configure global authentication behavior, driver verification modes, and operational rules.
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
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-on-surface-variant">Loading settings...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Settings Card */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
              <div className="p-6 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-primary-container text-on-primary-container">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-on-surface">
                      Driver Signup Authentication
                    </h2>
                    <p className="text-xs sm:text-sm text-on-surface-variant">
                      Manage SMS OTP verification requirements for new driver registrations
                    </p>
                  </div>
                </div>

                {otpVerificationEnabled ? (
                  <Badge variant="success" dot pulseDot>
                    Strict Mode Active
                  </Badge>
                ) : (
                  <Badge variant="warning" dot pulseDot>
                    Bypass Mode Active
                  </Badge>
                )}
              </div>

              <div className="p-6 space-y-6">
                {/* Toggle Switch Item */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface-container border border-border/70">
                  <div className="space-y-1 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm sm:text-base text-on-surface">
                        Driver Signup OTP Verification
                      </span>
                      {otpVerificationEnabled ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-amber-500" />
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {otpVerificationEnabled
                        ? 'Strict verification enabled: All drivers must verify with a valid SMS OTP sent to their mobile number. No bypass code or button is exposed in the app.'
                        : 'Bypass mode enabled: Drivers can sign up and proceed without SMS delivery using the admin demo OTP. The code is also surfaced on top of the app OTP screen.'}
                    </p>
                  </div>

                  {/* Toggle Button */}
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

                {/* Demo OTP Configuration */}
                <div
                  className={`p-4 rounded-xl border transition-all ${
                    !otpVerificationEnabled
                      ? 'bg-amber-500/5 border-amber-500/30'
                      : 'bg-surface-container/60 border-border opacity-75'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-surface border border-border shrink-0 mt-0.5">
                      <KeyRound className="w-4 h-4 text-on-surface" />
                    </div>
                    <div className="flex-1 space-y-3">
                      <div>
                        <label className="block text-sm font-semibold text-on-surface">
                          Configured Demo / Bypass OTP Code
                        </label>
                        <p className="text-xs text-on-surface-variant mt-0.5">
                          The exact PIN code accepted for verification when OTP bypass is active.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <input
                          type="text"
                          value={demoOtp}
                          onChange={(e) => setDemoOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                          maxLength={8}
                          placeholder="e.g. 123456"
                          className="w-full sm:w-48 px-3.5 py-2 rounded-xl bg-surface border border-border text-on-surface font-mono font-bold text-center tracking-widest text-base focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        />
                        <span className="text-xs text-on-surface-variant">
                          Default is usually <code className="px-1.5 py-0.5 bg-surface-container rounded border border-border font-bold">123456</code>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mode Explanation Notice */}
                <div className="p-4 rounded-xl bg-surface-container-low border border-border/80 flex items-start gap-3">
                  <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div className="text-xs text-on-surface-variant space-y-1">
                    <p className="font-semibold text-on-surface">
                      How does this affect the Driver Mobile App?
                    </p>
                    <ul className="list-disc list-inside space-y-0.5">
                      <li>
                        <strong>When strict (enabled):</strong> No demo buttons or demo code prompts appear in the driver app. Drivers must receive and enter an SMS code.
                      </li>
                      <li>
                        <strong>When bypassed (disabled):</strong> The driver app displays the admin-set demo code at the top of the OTP screen with a quick fill button, allowing one-tap verification.
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Card Footer with Last Updated */}
              <div className="px-6 py-4 bg-surface-container-low border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-on-surface-variant">
                <span>
                  {lastUpdated
                    ? `Last updated: ${new Date(lastUpdated).toLocaleString()}`
                    : 'System defaults in effect'}
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Save className="w-3.5 h-3.5" />}
                  onClick={handleSave}
                  isLoading={saving}
                >
                  Apply Settings
                </Button>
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
                  <span className="font-semibold text-on-surface">Production / Staging</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-on-surface-variant">Driver Auth Module</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Active (v1.0)
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/50">
                  <span className="text-on-surface-variant">SMS Gateway</span>
                  <span className="font-semibold text-on-surface">
                    {otpVerificationEnabled ? 'Live Gateway (Twilio/Fast2SMS)' : 'Bypass / In-Memory'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-on-surface-variant">Persistence Layer</span>
                  <span className="font-semibold text-on-surface">PostgreSQL System Settings</span>
                </div>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-border shadow-xs p-6 space-y-3">
              <h3 className="text-sm font-bold text-on-surface">Security & Audit Notice</h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Modifications to driver authentication policies are recorded in system logs. Ensure bypass mode is switched to strict mode before major public releases.
              </p>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

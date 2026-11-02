import { Injectable, Optional } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { AuditService } from '../../../shared/audit/audit.service';

export interface SystemSetting {
  key: string;
  value: string;
  description?: string;
  updated_at?: Date;
}

export interface AuthSettingsResponse {
  otpVerificationEnabled: boolean;
  demoOtp: string;
}

export interface SmsGatewaySettingsResponse {
  provider: string;
  fast2smsApiKey: string;
  forceLiveSms: boolean;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
  updated_at?: Date;
}

@Injectable()
export class SettingsService {
  private cache: Record<string, string> = {
    driver_signup_otp_verification_enabled: 'false',
    driver_signup_demo_otp: '123456',
    company_otp_verification_enabled: 'false',
    company_demo_otp: '123456',
    sms_provider: 'fast2sms',
    fast2sms_api_key: '',
    sms_force_live_gateway: 'false',
  };
  private cacheTimestamps: Record<string, number> = {};
  private readonly CACHE_TTL_MS = 60000; // 60 seconds TTL

  constructor(@Optional() private readonly auditService?: AuditService) {}

  /**
   * Fetch a setting value by key, with in-memory caching to avoid roundtrip latency
   */
  async getSetting(key: string, defaultValue: string = ''): Promise<string> {
    const now = Date.now();
    if (this.cache[key] !== undefined && this.cacheTimestamps[key] && now - this.cacheTimestamps[key] < this.CACHE_TTL_MS) {
      return this.cache[key];
    }

    try {
      const res = await pool.query(
        'SELECT value FROM system_settings WHERE key = $1',
        [key],
      );
      if (res.rows && res.rows.length > 0 && res.rows[0].value !== undefined) {
        this.cache[key] = res.rows[0].value;
        this.cacheTimestamps[key] = now;
        return res.rows[0].value;
      }
    } catch (err) {
      console.warn(`[SettingsService] Could not read setting '${key}':`, err);
    }
    return this.cache[key] !== undefined ? this.cache[key] : defaultValue;
  }

  /**
   * Get driver auth / signup OTP settings
   */
  async getDriverAuthSettings(): Promise<AuthSettingsResponse> {
    const enabledStr = await this.getSetting('driver_signup_otp_verification_enabled', 'false');
    const demoOtp = await this.getSetting('driver_signup_demo_otp', '123456');

    return {
      otpVerificationEnabled: enabledStr.toLowerCase() === 'true',
      demoOtp: demoOtp || '123456',
    };
  }

  /**
   * Get company auth / password reset OTP settings
   * Supports dynamic Strict Mode vs. configurable Bypass Mode via env or DB settings
   */
  async getCompanyAuthSettings(): Promise<AuthSettingsResponse> {
    const envCompanyEnabled = process.env.COMPANY_OTP_VERIFICATION_ENABLED;
    const envGlobalBypass =
      process.env.AUTH_BYPASS_MODE === 'true' ||
      process.env.BYPASS_MODE === 'true' ||
      process.env.DEV_OTP_BYPASS === 'true';
    const envDemoOtp = process.env.COMPANY_DEMO_OTP || process.env.DEMO_OTP;

    const dbCompanyEnabledStr = await this.getSetting('company_otp_verification_enabled', '');
    const dbDriverEnabledStr = await this.getSetting('driver_signup_otp_verification_enabled', 'false');
    const dbDemoOtp =
      (await this.getSetting('company_demo_otp', '')) ||
      (await this.getSetting('driver_signup_demo_otp', '123456'));

    let otpVerificationEnabled = false;
    if (envGlobalBypass) {
      otpVerificationEnabled = false;
    } else if (envCompanyEnabled !== undefined) {
      otpVerificationEnabled = envCompanyEnabled.trim().toLowerCase() === 'true';
    } else if (dbCompanyEnabledStr === 'false' || dbDriverEnabledStr.toLowerCase() === 'false') {
      // If either platform driver setting or company setting is in bypass mode, activate bypass mode
      otpVerificationEnabled = false;
    } else if (dbCompanyEnabledStr === 'true') {
      otpVerificationEnabled = true;
    } else {
      // By default, follow the platform-wide driver/admin bypass setting
      otpVerificationEnabled = dbDriverEnabledStr.toLowerCase() === 'true';
    }

    const demoOtp = (envDemoOtp && envDemoOtp.trim()) || (dbDemoOtp && dbDemoOtp.trim()) || '123456';

    return {
      otpVerificationEnabled,
      demoOtp,
    };
  }

  /**
   * Get SMS Gateway & Fast2SMS Settings
   */
  async getSmsGatewaySettings(): Promise<SmsGatewaySettingsResponse> {
    const provider = await this.getSetting('sms_provider', process.env.SMS_PROVIDER || 'fast2sms');
    const forceLiveSms = await this.getSetting('sms_force_live_gateway', 'true');
    const hasFast2smsKey = Boolean(process.env.FAST2SMS_API_KEY && process.env.FAST2SMS_API_KEY.trim());

    return {
      provider: provider || 'fast2sms',
      fast2smsApiKey: hasFast2smsKey ? '••••••••' : '',
      forceLiveSms: forceLiveSms.toLowerCase() === 'true',
      twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ? '••••••••' : '',
      twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ? '••••••••' : '',
      twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
    };
  }

  /**
   * Update SMS Gateway Operational Settings (from admin portal)
   * Note: Credentials (API keys) are managed securely via server environment (.env / Infisical)
   */
  async updateSmsGatewaySettings(
    dto: {
      provider?: string;
      fast2smsApiKey?: string;
      forceLiveSms?: boolean;
      twilioAccountSid?: string;
      twilioAuthToken?: string;
      twilioPhoneNumber?: string;
    },
    adminUserId?: number,
  ): Promise<SmsGatewaySettingsResponse> {
    if (dto.provider !== undefined) {
      await this.setSetting(
        'sms_provider',
        dto.provider,
        'Active SMS Gateway Provider (fast2sms, twilio, console)',
        adminUserId,
      );
    }
    if (dto.forceLiveSms !== undefined) {
      await this.setSetting(
        'sms_force_live_gateway',
        String(dto.forceLiveSms),
        'Force live SMS gateway dispatch in all environments including development',
        adminUserId,
      );
    }

    return this.getSmsGatewaySettings();
  }

  /**
   * Update or set a system setting
   */
  async setSetting(key: string, value: string, description?: string, adminUserId?: number): Promise<SystemSetting> {
    const prev = this.cache[key];
    this.cache[key] = value;
    this.cacheTimestamps[key] = Date.now();
    try {
      const query = `
        INSERT INTO system_settings (key, value, description, updated_at)
        VALUES ($1, $2, $3, NOW())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value,
            description = COALESCE(EXCLUDED.description, system_settings.description),
            updated_at = NOW()
        RETURNING *;
      `;
      const res = await pool.query(query, [key, value, description || null]);

      if (this.auditService && prev !== undefined && prev !== value) {
        await this.auditService.log({
          userId: adminUserId || null,
          action: 'SYSTEM_SETTINGS_UPDATED',
          entityType: 'settings',
          entityId: 0,
          previousValue: { [key]: prev },
          newValue: { [key]: value },
          metadata: { key, description },
        });
      }

      return res.rows[0] || { key, value };
    } catch (err) {
      console.warn(`[SettingsService] Could not persist setting '${key}' to DB:`, err);
      return { key, value, description, updated_at: new Date() };
    }
  }

  /**
   * Update driver auth / signup OTP settings (from admin portal)
   */
  async updateDriverAuthSettings(
    otpVerificationEnabled: boolean,
    demoOtp?: string,
  ): Promise<AuthSettingsResponse> {
    await this.setSetting(
      'driver_signup_otp_verification_enabled',
      String(otpVerificationEnabled),
      'Require OTP verification for driver mobile signup',
    );

    if (demoOtp && demoOtp.trim()) {
      await this.setSetting(
        'driver_signup_demo_otp',
        demoOtp.trim(),
        'Configured demonstration/bypass OTP code',
      );
    }

    // Keep company setting synchronized with global platform verification mode
    await this.setSetting(
      'company_otp_verification_enabled',
      String(otpVerificationEnabled),
      'Require OTP verification for company forgot and reset password flow',
    );

    if (demoOtp && demoOtp.trim()) {
      await this.setSetting(
        'company_demo_otp',
        demoOtp.trim(),
        'Configured demonstration/bypass OTP code for company password reset',
      );
    }

    return this.getDriverAuthSettings();
  }

  /**
   * Update company auth / password reset OTP settings (from admin portal)
   */
  async updateCompanyAuthSettings(
    otpVerificationEnabled: boolean,
    demoOtp?: string,
  ): Promise<AuthSettingsResponse> {
    await this.setSetting(
      'company_otp_verification_enabled',
      String(otpVerificationEnabled),
      'Require OTP verification for company forgot and reset password flow',
    );

    if (demoOtp && demoOtp.trim()) {
      await this.setSetting(
        'company_demo_otp',
        demoOtp.trim(),
        'Configured demonstration/bypass OTP code for company password reset',
      );
    }

    return this.getCompanyAuthSettings();
  }

  /**
   * List all system settings (for admin)
   */
  async getAllSettings(): Promise<SystemSetting[]> {
    const res = await pool.query('SELECT * FROM system_settings ORDER BY key ASC');
    return res.rows;
  }
}

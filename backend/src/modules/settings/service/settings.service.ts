import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';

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

@Injectable()
export class SettingsService {
  /**
   * Fetch a setting value by key, with fallback default
   */
  async getSetting(key: string, defaultValue: string = ''): Promise<string> {
    try {
      const res = await pool.query(
        'SELECT value FROM system_settings WHERE key = $1',
        [key],
      );
      if (res.rows && res.rows.length > 0 && res.rows[0].value !== undefined) {
        return res.rows[0].value;
      }
    } catch (err) {
      console.warn(`[SettingsService] Could not read setting '${key}':`, err);
    }
    return defaultValue;
  }

  /**
   * Get driver auth / signup OTP settings
   */
  async getDriverAuthSettings(): Promise<AuthSettingsResponse> {
    const enabledStr = await this.getSetting('driver_signup_otp_verification_enabled', 'true');
    const demoOtp = await this.getSetting('driver_signup_demo_otp', '123456');

    return {
      otpVerificationEnabled: enabledStr.toLowerCase() === 'true',
      demoOtp: demoOtp || '123456',
    };
  }

  /**
   * Update or set a system setting
   */
  async setSetting(key: string, value: string, description?: string): Promise<SystemSetting> {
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
    return res.rows[0] || { key, value };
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

    return this.getDriverAuthSettings();
  }

  /**
   * List all system settings (for admin)
   */
  async getAllSettings(): Promise<SystemSetting[]> {
    const res = await pool.query('SELECT * FROM system_settings ORDER BY key ASC');
    return res.rows;
  }
}

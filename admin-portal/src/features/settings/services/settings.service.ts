import { apiClient } from '../../../services/apiClient';
import type { AdminSettingsResponse, UpdateDriverAuthSettingsPayload } from '../types';

export const settingsService = {
  /**
   * Fetch all system settings
   */
  async getSettings(): Promise<AdminSettingsResponse> {
    return apiClient.get<AdminSettingsResponse>('/admin/settings');
  },

  /**
   * Update driver signup OTP verification toggle and demo OTP code
   */
  async updateDriverAuthSettings(payload: UpdateDriverAuthSettingsPayload): Promise<AdminSettingsResponse> {
    return apiClient.patch<AdminSettingsResponse>('/admin/settings/driver-auth', payload);
  },
};

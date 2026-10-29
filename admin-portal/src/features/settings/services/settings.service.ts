import { apiClient } from '../../../services/apiClient';
import type {
  AdminSettingsResponse,
  UpdateDriverAuthSettingsPayload,
  SmsGatewaySettingsResponse,
  UpdateSmsGatewaySettingsPayload,
  TestSmsDispatchPayload,
  TestSmsDispatchResponse,
} from '../types';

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

  /**
   * Fetch current SMS Gateway / Fast2SMS configuration
   */
  async getSmsGatewaySettings(): Promise<SmsGatewaySettingsResponse> {
    return apiClient.get<SmsGatewaySettingsResponse>('/admin/settings/sms-gateway');
  },

  /**
   * Update SMS Gateway / Fast2SMS configuration
   */
  async updateSmsGatewaySettings(payload: UpdateSmsGatewaySettingsPayload): Promise<SmsGatewaySettingsResponse> {
    return apiClient.patch<SmsGatewaySettingsResponse>('/admin/settings/sms-gateway', payload);
  },

  /**
   * Send a live test SMS through the configured gateway
   */
  async testSmsGateway(payload: TestSmsDispatchPayload): Promise<TestSmsDispatchResponse> {
    return apiClient.post<TestSmsDispatchResponse>('/admin/settings/sms-gateway/test', payload);
  },
};

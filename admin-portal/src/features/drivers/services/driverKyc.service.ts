import { apiClient } from '../../../services/apiClient';
import type { KycQueueItem, AdminKycDossier, Driver } from '../types';

export interface KycQueueResponse {
  success: boolean;
  message?: string;
  data: {
    drivers: KycQueueItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

export interface KycDossierResponse {
  success: boolean;
  message?: string;
  data: AdminKycDossier;
}

export interface ActionResponse {
  success: boolean;
  message: string;
  data?: any;
}

export const driverKycService = {
  /**
   * Fetch all drivers awaiting verification or in onboarding
   */
  async getKycQueue(page: number = 1, limit: number = 50): Promise<KycQueueResponse> {
    return apiClient.get<KycQueueResponse>('/admin/drivers/kyc/queue', { page, limit });
  },

  /**
   * Fetch complete dossier for inspection with presigned R2 preview URLs
   */
  async getKycDossier(driverId: number): Promise<KycDossierResponse> {
    return apiClient.get<KycDossierResponse>(`/admin/drivers/kyc/${driverId}`);
  },

  /**
   * Admin approves driver KYC dossier -> status becomes 'active'
   */
  async approveDriverKyc(
    driverId: number,
    payload?: { note?: string; custom_message?: string; send_notification?: boolean }
  ): Promise<ActionResponse> {
    const id = Number(driverId);
    if (!id || isNaN(id)) {
      throw new Error(`Invalid driver ID: ${driverId}`);
    }
    return apiClient.post<ActionResponse>(`/admin/drivers/kyc/${id}/approve`, payload || {});
  },

  /**
   * Admin rejects driver KYC dossier with explanation note and rejected fields
   */
  async rejectDriverKyc(
    driverId: number,
    payload: { reason?: string; rejection_reason?: string; rejected_fields?: string[] }
  ): Promise<ActionResponse> {
    const id = Number(driverId);
    if (!id || isNaN(id)) {
      throw new Error(`Invalid driver ID: ${driverId}`);
    }
    const finalReason = payload.rejection_reason || payload.reason || '';
    return apiClient.post<ActionResponse>(`/admin/drivers/kyc/${id}/reject`, {
      rejection_reason: finalReason,
      reason: finalReason,
      rejected_fields: payload.rejected_fields || [],
    });
  },

  /**
   * Get all fleet drivers (with optional status and search filter)
   */
  async getAllDrivers(params?: { status?: string; search?: string }): Promise<{ success: boolean; data: Driver[] }> {
    return apiClient.get<{ success: boolean; data: Driver[] }>('/drivers', params);
  },

  /**
   * Admin blocks / suspends a driver, immediately terminating active sessions
   */
  async blockDriver(driverId: number, reason?: string): Promise<ActionResponse> {
    const id = Number(driverId);
    if (!id || isNaN(id)) {
      throw new Error(`Invalid driver ID: ${driverId}`);
    }
    return apiClient.post<ActionResponse>(`/admin/drivers/${id}/block`, { reason });
  },

  /**
   * Admin allows / unblocks a driver, restoring active status
   */
  async unblockDriver(driverId: number): Promise<ActionResponse> {
    const id = Number(driverId);
    if (!id || isNaN(id)) {
      throw new Error(`Invalid driver ID: ${driverId}`);
    }
    return apiClient.post<ActionResponse>(`/admin/drivers/${id}/allow`, {});
  },
};

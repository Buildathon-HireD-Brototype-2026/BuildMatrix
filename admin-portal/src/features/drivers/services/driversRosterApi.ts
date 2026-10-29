import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import type { DriverRosterItem, DriverCalendarMonth } from '../types';

export const driversRosterApi = {
  /**
   * Get daily driver availability roster combining shifts & booked trips.
   * Endpoint: GET /api/v1/admin/drivers/roster?date=YYYY-MM-DD
   */
  async getRoster(params?: { date?: string; district?: string; search?: string }): Promise<DriverRosterItem[]> {
    const res = await apiClient.get<ApiResponse<DriverRosterItem[]> | DriverRosterItem[]>('/admin/drivers/roster', params);
    if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) {
      return res.data;
    }
    if (Array.isArray(res)) return res;
    return [];
  },

  /**
   * Get monthly calendar of shifts and trips for an individual driver.
   * Endpoint: GET /api/v1/admin/drivers/admin/:id/calendar?month=YYYY-MM
   */
  async getDriverCalendar(driverId: number, month?: string): Promise<DriverCalendarMonth> {
    const res = await apiClient.get<ApiResponse<DriverCalendarMonth> | DriverCalendarMonth>(
      `/admin/drivers/${driverId}/calendar`,
      { month },
    );
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as DriverCalendarMonth;
  },
};

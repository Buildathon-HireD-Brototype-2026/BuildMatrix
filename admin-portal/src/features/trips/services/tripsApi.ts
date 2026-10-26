import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { AdminTrip } from '../types';

export interface AssignableDriver {
  id: number;
  user_id: number;
  name?: string;
  phone?: string;
  license_number?: string;
  status: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  proximity_score?: number;
  availability_status?: 'available' | 'booked' | 'leave' | 'unavailable' | 'off_duty';
  conflict_trip?: string | null;
  shift_window?: string | null;
}

export class TripsApi {
  /**
   * Fetch all trips across all companies.
   * Endpoint: GET /api/v1/admin/trips
   */
  async getAll(): Promise<AdminTrip[]> {
    const res = await apiClient.get<ApiResponse<AdminTrip[]> | AdminTrip[]>('/admin/trips');
    if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) {
      return res.data;
    }
    if (Array.isArray(res)) {
      return res;
    }
    return [];
  }

  /**
   * Get single trip details by ID or Trip Number.
   * Endpoint: GET /api/v1/admin/trips/:id
   */
  async getById(id: number | string): Promise<AdminTrip> {
    const res = await apiClient.get<ApiResponse<AdminTrip> | AdminTrip>(`/admin/trips/${id}`);
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Assign or Re-assign a driver to a trip.
   * Endpoint: PATCH /api/v1/admin/trips/:id/assign
   */
  async assignDriver(
    id: number | string,
    driverId: number,
    notes?: string,
    opts?: { allow_ongoing_reassignment?: boolean; reassignment_reason?: string },
  ): Promise<AdminTrip> {
    const res = await apiClient.patch<ApiResponse<AdminTrip> | AdminTrip>(`/admin/trips/${id}/assign`, {
      driver_id: driverId,
      notes,
      ...opts,
    });
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Update the agreed fare / trip amount for an unclosed trip.
   * Endpoint: PATCH /api/v1/admin/trips/:id/amount
   */
  async updateTripAmount(id: number | string, tripAmount: number, notes?: string): Promise<AdminTrip> {
    const res = await apiClient.patch<ApiResponse<AdminTrip> | AdminTrip>(`/admin/trips/${id}/amount`, {
      trip_amount: tripAmount,
      notes,
    });
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Override trip ETA or duration for an active trip (Admin).
   * Endpoint: PATCH /api/v1/admin/trips/:id/eta
   */
  async updateTripEta(
    id: number | string,
    payload: { eta?: string; estimated_duration_minutes?: number; notes?: string },
  ): Promise<AdminTrip> {
    const res = await apiClient.patch<ApiResponse<AdminTrip> | AdminTrip>(`/admin/trips/${id}/eta`, payload);
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Start a trip (transitions status from 'assigned' to 'ongoing').
   * Endpoint: POST /api/v1/admin/trips/:id/start
   */
  async startTrip(id: number | string, startSelfieUrl?: string): Promise<AdminTrip> {
    const res = await apiClient.post<ApiResponse<AdminTrip> | AdminTrip>(`/admin/trips/${id}/start`, {
      start_selfie_url: startSelfieUrl,
    });
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Cancel a trip with an optional reason.
   * Endpoint: PATCH /api/v1/admin/trips/:id/cancel
   */
  async cancelTrip(id: number | string, reason?: string): Promise<AdminTrip> {
    const res = await apiClient.patch<ApiResponse<AdminTrip> | AdminTrip>(`/admin/trips/${id}/cancel`, {
      reason,
    });
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Fetch active drivers sorted by proximity to pickup location with real-time availability.
   */
  async getDrivers(opts?: { pincode?: string; district?: string; state?: string; date?: string; time?: string }): Promise<AssignableDriver[]> {
    try {
      const query: Record<string, string> = {};
      if (opts?.pincode?.trim()) query.pickup_pincode = opts.pincode.trim();
      if (opts?.district?.trim()) query.pickup_district = opts.district.trim();
      if (opts?.state?.trim()) query.pickup_state = opts.state.trim();
      if (opts?.date?.trim()) query.date = opts.date.trim();
      if (opts?.time?.trim()) query.time = opts.time.trim();

      const res = await apiClient.get<ApiResponse<AssignableDriver[]> | AssignableDriver[]>('/admin/drivers', query);
      if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) return res.data;
      if (Array.isArray(res)) return res;
      return [];
    } catch {
      return [];
    }
  }
}

export const tripsApi = new TripsApi();

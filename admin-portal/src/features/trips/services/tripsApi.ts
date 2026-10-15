import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { AdminTrip, TripQueryParams } from '../types';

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
   * Endpoint: GET /api/v1/trips
   */
  async getAll(params?: TripQueryParams): Promise<AdminTrip[]> {
    const queryParams: Record<string, string | number | boolean | undefined> = {};
    if (params?.status && params.status !== 'all') {
      queryParams.status = params.status;
    }
    if (params?.search && params.search.trim() !== '') {
      queryParams.search = params.search.trim();
    }
    if (params?.sort) {
      queryParams.sort = params.sort;
    }

    const res = await apiClient.get<ApiResponse<AdminTrip[]> | AdminTrip[]>('/trips', queryParams);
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
   * Endpoint: GET /api/v1/trips/:id
   */
  async getById(id: number | string): Promise<AdminTrip> {
    const res = await apiClient.get<ApiResponse<AdminTrip> | AdminTrip>(`/trips/${id}`);
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Assign or Re-assign a driver to a trip.
   * Endpoint: PATCH /api/v1/trips/:id/assign
   */
  async assignDriver(id: number | string, driverId: number, notes?: string): Promise<AdminTrip> {
    const res = await apiClient.patch<ApiResponse<AdminTrip> | AdminTrip>(`/trips/${id}/assign`, {
      driver_id: driverId,
      notes,
    });
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Start a trip (transitions status from 'assigned' to 'ongoing').
   * Endpoint: POST /api/v1/trips/:id/start
   */
  async startTrip(id: number | string, startSelfieUrl?: string): Promise<AdminTrip> {
    const res = await apiClient.post<ApiResponse<AdminTrip> | AdminTrip>(`/trips/${id}/start`, {
      start_selfie_url: startSelfieUrl,
    });
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminTrip;
  }

  /**
   * Cancel a trip with an optional reason.
   * Endpoint: PATCH /api/v1/trips/:id/cancel
   */
  async cancelTrip(id: number | string, reason?: string): Promise<AdminTrip> {
    const res = await apiClient.patch<ApiResponse<AdminTrip> | AdminTrip>(`/trips/${id}/cancel`, {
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

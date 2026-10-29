import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import {
  AdminOrder,
  AcceptOrderPayload,
  RejectOrderPayload,
  OrderQueryParams,
  CreateManualOrderPayload,
} from '../types';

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
  proximity_score?: number;   // 0=exact pincode, 1=district, 2=state, 3=other
  availability_status?: 'available' | 'booked' | 'leave' | 'unavailable' | 'off_duty';
  conflict_trip?: string | null;
  shift_window?: string | null;
}

export interface TripInfo {
  id: number;
  trip_number?: string;
  order_id: number;
  driver_id?: number | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_license?: string | null;
  driver_license_number?: string | null;
  driver_license_expiry?: string | null;
  driver_address?: string | null;
  driver_status?: string | null;
  driver_city?: string | null;
  driver_state?: string | null;
  driver_pincode?: string | null;
  driver_snapshot?: Record<string, any> | null;
  trip_amount: number;
  status: 'unassigned' | 'assigned' | 'ongoing' | 'closed' | 'completed' | 'cancelled';
  notes?: string | null;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  eta?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  created_at: string;
  updated_at: string;
}

export class OrdersApi {
  /**
   * Fetch all orders across all companies.
   * Endpoint: GET /api/v1/admin/orders (or /api/v1/orders)
   */
  async getAll(params?: OrderQueryParams): Promise<AdminOrder[]> {
    const queryParams: Record<string, string | number | boolean | undefined> = {};
    if (params?.status && params.status !== 'all') {
      queryParams.status = params.status;
    }
    if (params?.source && params.source !== 'all') {
      queryParams.source = params.source;
    }
    if (params?.search && params.search.trim() !== '') {
      queryParams.search = params.search.trim();
    }
    if (params?.sort) {
      queryParams.sort = params.sort;
    }

    const res = await apiClient.get<ApiResponse<AdminOrder[]> | AdminOrder[]>('/admin/orders', queryParams);
    if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) {
      return res.data;
    }
    if (Array.isArray(res)) {
      return res;
    }
    return [];
  }

  /**
   * Create an order manually on behalf of a company.
   * Endpoint: POST /api/v1/admin/orders
   */
  async create(payload: CreateManualOrderPayload): Promise<AdminOrder> {
    const res = await apiClient.post<ApiResponse<AdminOrder> | AdminOrder>('/admin/orders', payload);
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminOrder;
  }

  /**
   * Get single order details by ID.
   * Endpoint: GET /api/v1/admin/orders/:id
   */
  async getById(id: number | string): Promise<AdminOrder> {
    const res = await apiClient.get<ApiResponse<AdminOrder> | AdminOrder>(`/admin/orders/${id}`);
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminOrder;
  }

  /**
   * Accept an order and create linked trip.
   * Endpoint: POST /api/v1/admin/orders/:id/accept
   */
  async accept(id: number | string, payload: AcceptOrderPayload): Promise<{ order: AdminOrder; trip?: unknown }> {
    const res = await apiClient.post<ApiResponse<{ order: AdminOrder; trip?: unknown }> | { order: AdminOrder; trip?: unknown }>(
      `/admin/orders/${id}/accept`,
      payload
    );
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as { order: AdminOrder; trip?: unknown };
  }

  /**
   * Reject an order with mandatory reason.
   * Endpoint: POST /api/v1/admin/orders/:id/reject
   */
  async reject(id: number | string, payload: RejectOrderPayload): Promise<AdminOrder> {
    const res = await apiClient.post<ApiResponse<AdminOrder> | AdminOrder>(
      `/admin/orders/${id}/reject`,
      payload
    );
    if (res && typeof res === 'object' && 'data' in res && res.data) {
      return res.data;
    }
    return res as AdminOrder;
  }

  /**
   * Fetch the linked trip (with driver info) for a given order.
   * Endpoint: GET /api/v1/admin/orders/:id/trip
   */
  async getOrderTrip(orderId: number | string): Promise<TripInfo | null> {
    try {
      const res = await apiClient.get<ApiResponse<TripInfo | null> | TripInfo | null>(`/admin/orders/${orderId}/trip`);
      if (res && typeof res === 'object' && 'data' in res) return (res as ApiResponse<TripInfo | null>).data;
      return (res as TripInfo | null);
    } catch {
      return null;
    }
  }

  /**
   * Re-assign (or first-assign) a driver to an existing trip.
   * Endpoint: PATCH /api/v1/admin/trips/:tripId/assign
   */
  async reassignDriver(
    tripId: number | string,
    driverId: number,
    opts?: { notes?: string; allow_ongoing_reassignment?: boolean; reassignment_reason?: string },
  ): Promise<TripInfo> {
    const res = await apiClient.patch<ApiResponse<TripInfo> | TripInfo>(
      `/admin/trips/${tripId}/assign`,
      { driver_id: driverId, ...opts },
    );
    if (res && typeof res === 'object' && 'data' in res && (res as any).data) {
      return (res as ApiResponse<TripInfo>).data;
    }
    return res as TripInfo;
  }

  /**
   * Fetch active drivers sorted by proximity to the pickup location.
   * Uses pincode → district → state tier scoring from postal_pincode_cache.
   * Endpoint: GET /api/v1/admin/drivers?pickup_pincode=670641&pickup_district=Kannur&pickup_state=Kerala
   */
  async getDrivers(opts?: { pincode?: string; district?: string; state?: string; date?: string; time?: string }): Promise<AssignableDriver[]> {
    try {
      const query: Record<string, string> = {};
      if (opts?.pincode?.trim())  query.pickup_pincode  = opts.pincode.trim();
      if (opts?.district?.trim()) query.pickup_district = opts.district.trim();
      if (opts?.state?.trim())    query.pickup_state    = opts.state.trim();
      if (opts?.date?.trim())     query.date            = opts.date.trim();
      if (opts?.time?.trim())     query.time            = opts.time.trim();

      const res = await apiClient.get<ApiResponse<AssignableDriver[]> | AssignableDriver[]>('/admin/drivers', query);
      if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) return res.data;
      if (Array.isArray(res)) return res;
      return [];
    } catch {
      return [];
    }
  }
}

export const ordersApi = new OrdersApi();

import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { AdminOrder, AcceptOrderPayload, RejectOrderPayload, OrderQueryParams } from '../types';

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
    if (params?.search && params.search.trim() !== '') {
      queryParams.search = params.search.trim();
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
   * Fetch active drivers sorted by proximity to the pickup location.
   * Uses pincode → district → state tier scoring from postal_pincode_cache.
   * Endpoint: GET /api/v1/admin/drivers?pickup_pincode=670641&pickup_district=Kannur&pickup_state=Kerala
   */
  async getDrivers(opts?: { pincode?: string; district?: string; state?: string }): Promise<AssignableDriver[]> {
    try {
      const query: Record<string, string> = {};
      if (opts?.pincode?.trim())  query.pickup_pincode  = opts.pincode.trim();
      if (opts?.district?.trim()) query.pickup_district = opts.district.trim();
      if (opts?.state?.trim())    query.pickup_state    = opts.state.trim();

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

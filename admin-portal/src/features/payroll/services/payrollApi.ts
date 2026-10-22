import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { tripsApi } from '../../trips/services/tripsApi';
import { AdminTrip } from '../../trips/types';
import { PayrollRecord } from '../types';

export class PayrollApi {
  private tripCache: Map<number, AdminTrip> = new Map();

  private async getTripsMap(): Promise<Map<number, AdminTrip>> {
    if (this.tripCache.size > 0) {
      return this.tripCache;
    }
    try {
      const trips = await tripsApi.getAll();
      for (const trip of trips) {
        if (trip.id !== undefined && trip.id !== null) {
          this.tripCache.set(Number(trip.id), trip);
        }
      }
    } catch (err) {
      console.warn('[PayrollApi] Could not preload trips context:', err);
    }
    return this.tripCache;
  }

  private enrichRecord(record: any, tripsMap?: Map<number, AdminTrip>): PayrollRecord {
    const tripId = Number(record.trip_id);
    const trip = tripsMap ? tripsMap.get(tripId) : this.tripCache.get(tripId);

    const tripFare = Number(record.trip_amount) || Number(trip?.trip_amount) || 0;
    const appliedRate = Number(record.applied_rate) || Number(trip?.driver_share_percent) || 30;
    
    // Check if recorded amounts are zero despite a valid trip fare and applied rate
    let driverAmount = Number(record.driver_amount) || Number(trip?.driver_share_amount) || 0;
    if (driverAmount <= 0 && tripFare > 0 && appliedRate > 0) {
      driverAmount = Math.round((tripFare * appliedRate) / 100 * 100) / 100;
    }

    // Platform share is explicitly stored, or falls back to company_amount / trip share / computed difference
    let platformAmount =
      record.platform_amount !== undefined && record.platform_amount !== null && Number(record.platform_amount) > 0
        ? Number(record.platform_amount)
        : record.company_amount !== undefined && record.company_amount !== null && Number(record.company_amount) > 0
        ? Number(record.company_amount)
        : trip?.platform_share_amount !== undefined && trip?.platform_share_amount !== null && Number(trip.platform_share_amount) > 0
        ? Number(trip.platform_share_amount)
        : trip?.company_share_amount !== undefined && trip?.company_share_amount !== null && Number(trip.company_share_amount) > 0
        ? Number(trip.company_share_amount)
        : Math.max(0, Math.round((tripFare - driverAmount) * 100) / 100);

    return {
      id: Number(record.id),
      trip_id: tripId,
      driver_id: Number(record.driver_id || trip?.driver_id || 0),
      company_id: Number(record.company_id || trip?.company_id || 0),
      trip_amount: tripFare,
      applied_rate: appliedRate,
      driver_amount: driverAmount,
      platform_amount: platformAmount,
      company_amount: platformAmount,
      total_amount: Number(record.total_amount) || tripFare,
      payment_status: record.payment_status || 'pending',
      payout_status: record.payout_status || 'credited',
      created_at: record.created_at || new Date().toISOString(),
      updated_at: record.updated_at || record.created_at || new Date().toISOString(),

      // Enriched context
      driver_name: record.driver_name || trip?.driver_name || `Driver #${record.driver_id}`,
      driver_phone: record.driver_phone || trip?.driver_phone || null,
      driver_email: record.driver_email || null,
      driver_license_number: record.driver_license_number || trip?.driver_license_number || null,
      trip_number: record.trip_number || trip?.trip_number || (tripId ? `TRP-${tripId}` : '—'),
      trip_status: record.trip_status || trip?.status || 'completed',
      company_name: record.company_name || trip?.company_name || `Company #${record.company_id}`,
      order_id: record.order_id || trip?.order_id || null,
      order_number: record.order_number || trip?.order_number || null,
      pickup_location: record.pickup_location || trip?.pickup_location || null,
      drop_location: record.drop_location || trip?.drop_location || null,
    };
  }

  /**
   * Fetch all payroll records from the backend API.
   * Endpoint: GET /api/v1/admin/payroll (or /payroll)
   */
  async getAll(): Promise<PayrollRecord[]> {
    const tripsMap = await this.getTripsMap();
    try {
      const res = await apiClient.get<ApiResponse<any[]> | any[]>('/admin/payroll');
      const rawRecords: any[] =
        res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];

      return rawRecords.map((r) => this.enrichRecord(r, tripsMap));
    } catch (err: any) {
      // Fallback try '/payroll' if admin prefix differs
      try {
        const resFallback = await apiClient.get<ApiResponse<any[]> | any[]>('/payroll');
        const rawRecords: any[] =
          resFallback && typeof resFallback === 'object' && 'data' in resFallback && Array.isArray(resFallback.data)
            ? resFallback.data
            : Array.isArray(resFallback)
            ? resFallback
            : [];
        return rawRecords.map((r) => this.enrichRecord(r, tripsMap));
      } catch {
        throw err;
      }
    }
  }

  /**
   * Fetch a single payroll record by ID.
   * Endpoint: GET /api/v1/admin/payroll/:id
   */
  async getById(id: number | string): Promise<PayrollRecord | null> {
    const tripsMap = await this.getTripsMap();
    try {
      const res = await apiClient.get<ApiResponse<any> | any>(`/admin/payroll/${id}`);
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      if (raw && typeof raw === 'object' && (raw.id || raw.trip_id)) {
        return this.enrichRecord(raw, tripsMap);
      }
    } catch (err: any) {
      console.warn(`[PayrollApi] GET /admin/payroll/${id} error, attempting fallback lookup:`, err?.message);
    }

    // Fallback: search in all records
    const all = await this.getAll();
    return all.find((r) => String(r.id) === String(id) || String(r.trip_id) === String(id)) || null;
  }

  /**
   * Fetch payroll record for a specific trip.
   * Endpoint: GET /api/v1/admin/payroll/trip/:tripId
   */
  async getByTripId(tripId: number | string): Promise<PayrollRecord | null> {
    const tripsMap = await this.getTripsMap();
    try {
      const res = await apiClient.get<ApiResponse<any> | any>(`/admin/payroll/trip/${tripId}`);
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      if (raw && typeof raw === 'object' && raw.id) {
        return this.enrichRecord(raw, tripsMap);
      }
    } catch (err: any) {
      console.warn(`[PayrollApi] GET /admin/payroll/trip/${tripId} error:`, err?.message);
    }
    return null;
  }

  /**
   * Fetch all payroll records for a specific driver.
   * Endpoint: GET /api/v1/admin/payroll/driver/:driverId
   */
  async getByDriverId(driverId: number | string): Promise<PayrollRecord[]> {
    const tripsMap = await this.getTripsMap();
    try {
      const res = await apiClient.get<ApiResponse<any[]> | any[]>(`/admin/payroll/driver/${driverId}`);
      const raw = res && typeof res === 'object' && 'data' in res && Array.isArray(res.data) ? res.data : Array.isArray(res) ? res : [];
      return raw.map((r) => this.enrichRecord(r, tripsMap));
    } catch (err: any) {
      console.warn(`[PayrollApi] GET /admin/payroll/driver/${driverId} error:`, err?.message);
      return [];
    }
  }
}

export const payrollApi = new PayrollApi();

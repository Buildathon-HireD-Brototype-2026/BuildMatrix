import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { tripsApi } from '../../trips/services/tripsApi';
import { AdminExpense } from '../types';

export interface BackendTripExpense {
  id: number;
  trip_id: number;
  expense_type: 'toll' | 'parking' | 'fuel' | 'other';
  amount: number | string;
  description?: string | null;
  receipt_url?: string | null;
  status?: 'pending' | 'reimbursed';
  reimbursed_at?: string | null;
  reimbursed_by?: number | null;
  wallet_transaction_id?: number | null;
  created_at: string;
}

export class ExpensesApi {
  // Cache of expense ID -> trip ID to avoid redundant scans
  private expenseTripMap = new Map<number, number>();

  /**
   * Fetch all operational expenses across all trips.
   * Leverages high-performance direct endpoint: GET /api/v1/admin/expenses
   * with fallback to trip-by-trip aggregation.
   */
  async getAll(): Promise<AdminExpense[]> {
    try {
      const res = await apiClient.get<ApiResponse<AdminExpense[]> | AdminExpense[]>('/admin/expenses');
      const rawExpenses: AdminExpense[] =
        res && typeof res === 'object' && 'data' in res && Array.isArray((res as any).data)
          ? (res as any).data
          : Array.isArray(res)
          ? res
          : [];

      if (rawExpenses.length > 0) {
        return rawExpenses.map((exp) => {
          this.expenseTripMap.set(Number(exp.id), Number(exp.trip_id));
          return {
            ...exp,
            id: Number(exp.id),
            trip_id: Number(exp.trip_id),
            amount: Number(exp.amount),
            status: exp.status || 'pending',
            category: exp.expense_type ? exp.expense_type.toUpperCase() : 'OTHER',
            date: exp.created_at,
            receiptUrl: exp.receipt_url || undefined,
            tripId: exp.trip_id,
            driverName: exp.driver_name || undefined,
          };
        }).sort((a, b) => Number(b.id) - Number(a.id));
      }
    } catch (directErr) {
      console.warn('Direct GET /admin/expenses failed, falling back to trip iteration:', directErr);
    }

    const trips = await tripsApi.getAll();
    if (!trips || trips.length === 0) {
      return [];
    }

    const expensePromises = trips.map(async (trip) => {
      try {
        const res = await apiClient.get<ApiResponse<BackendTripExpense[]> | BackendTripExpense[]>(
          `/admin/expenses/trip/${trip.id}`
        );
        const rawExpenses: BackendTripExpense[] =
          res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)
            ? res.data
            : Array.isArray(res)
            ? res
            : [];

        // Cache expense -> trip mapping
        for (const exp of rawExpenses) {
          this.expenseTripMap.set(Number(exp.id), Number(trip.id));
        }

        return rawExpenses.map((exp): AdminExpense => ({
          id: exp.id,
          trip_id: exp.trip_id,
          expense_type: exp.expense_type,
          amount: Number(exp.amount),
          description: exp.description || null,
          receipt_url: exp.receipt_url || null,
          status: exp.status || 'pending',
          reimbursed_at: exp.reimbursed_at || null,
          reimbursed_by: exp.reimbursed_by || null,
          wallet_transaction_id: exp.wallet_transaction_id || null,
          created_at: exp.created_at,
          trip_number: trip.trip_number || `TRP-${trip.id}`,
          order_id: trip.order_id,
          order_number: trip.order_number,
          company_id: trip.company_id,
          company_name: trip.company_name || trip.company_snapshot?.name || null,
          company_phone: trip.company_phone || trip.company_snapshot?.phone || null,
          company_email: trip.company_email || trip.company_snapshot?.email || null,
          company_address: trip.company_address || trip.company_snapshot?.address || null,
          driver_id: trip.driver_id,
          driver_name: trip.driver_name || trip.driver_snapshot?.name || null,
          driver_phone: trip.driver_phone || trip.driver_snapshot?.phone || null,
          driver_license_number: trip.driver_license_number || trip.driver_snapshot?.license_number || null,
          driver_address: trip.driver_address || trip.driver_snapshot?.address || null,
          pickup_location: trip.pickup_location,
          drop_location: trip.drop_location,
          vehicle_type: trip.vehicle_type,
          scheduled_at: trip.scheduled_at,
          trip_status: trip.status,
          // Compatibility fields
          category: exp.expense_type.toUpperCase(),
          date: exp.created_at,
          receiptUrl: exp.receipt_url || undefined,
          tripId: exp.trip_id,
          driverName: trip.driver_name || trip.driver_snapshot?.name || undefined,
        }));
      } catch (err) {
        console.warn(`Failed to fetch expenses for trip ${trip.id}:`, err);
        return [];
      }
    });

    const results = await Promise.all(expensePromises);
    return results.flat().sort((a, b) => Number(b.id) - Number(a.id));
  }

  /**
   * Fetch a single expense by its unique ID.
   * Leverages GET /api/v1/admin/expenses/:id with fallback to trip lookup.
   */
  async getById(id: number | string): Promise<AdminExpense> {
    const numId = Number(id);
    if (isNaN(numId) || numId <= 0) {
      throw new Error('Expense not found');
    }

    try {
      const res = await apiClient.get<ApiResponse<AdminExpense> | AdminExpense>(`/admin/expenses/${numId}`);
      const directExpense: AdminExpense | null =
        res && typeof res === 'object' && 'data' in res && (res as any).data
          ? (res as any).data
          : res && typeof res === 'object' && 'id' in res
          ? (res as AdminExpense)
          : null;

      if (directExpense && directExpense.id) {
        return {
          ...directExpense,
          id: Number(directExpense.id),
          trip_id: Number(directExpense.trip_id),
          amount: Number(directExpense.amount),
          status: directExpense.status || 'pending',
          category: directExpense.expense_type ? directExpense.expense_type.toUpperCase() : 'OTHER',
          date: directExpense.created_at,
          receiptUrl: directExpense.receipt_url || undefined,
          tripId: directExpense.trip_id,
          driverName: directExpense.driver_name || undefined,
        };
      }
    } catch (directErr) {
      console.warn(`Direct GET /admin/expenses/${numId} failed, falling back to trip lookup:`, directErr);
    }

    let targetTripId: number | null = this.expenseTripMap.get(numId) ?? null;
    let fallbackExpense: BackendTripExpense | null = null;

    if (!targetTripId) {
      const trips = await tripsApi.getAll();
      if (!trips || trips.length === 0) {
        throw new Error('Expense not found');
      }

      const results = await Promise.all(
        trips.map(async (trip) => {
          try {
            const res = await apiClient.get<ApiResponse<BackendTripExpense[]> | BackendTripExpense[]>(
              `/admin/expenses/trip/${trip.id}`
            );
            const list: BackendTripExpense[] =
              res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)
                ? res.data
                : Array.isArray(res)
                ? res
                : [];

            const match = list.find((e) => Number(e.id) === numId);
            if (match) {
              return { tripId: Number(trip.id), expense: match };
            }
          } catch {
            // Ignore single trip query failure
          }
          return null;
        })
      );

      const found = results.find((r) => r !== null);
      if (found) {
        targetTripId = found.tripId;
        fallbackExpense = found.expense;
        this.expenseTripMap.set(numId, targetTripId);
      }
    }

    if (!targetTripId) {
      throw new Error('Expense not found');
    }

    const fullTrip = await tripsApi.getById(targetTripId);
    if (!fallbackExpense) {
      const match = fullTrip.expenses?.find((e) => Number(e.id) === numId);
      if (match) {
        fallbackExpense = {
          id: Number(match.id),
          trip_id: Number(match.trip_id),
          expense_type: (match.expense_type?.toLowerCase() as BackendTripExpense['expense_type']) || 'other',
          amount: match.amount,
          description: match.description || null,
          receipt_url: match.receipt_url || null,
          status: (match as any).status || 'pending',
          reimbursed_at: (match as any).reimbursed_at || null,
          created_at: match.created_at || new Date().toISOString(),
        };
      }
    }

    if (!fallbackExpense) {
      throw new Error('Expense not found');
    }

    const enrichedExpense = fullTrip.expenses?.find((e) => Number(e.id) === numId);
    const receiptUrl = enrichedExpense?.receipt_url || fallbackExpense.receipt_url || null;

    return {
      id: fallbackExpense.id,
      trip_id: fallbackExpense.trip_id,
      expense_type: fallbackExpense.expense_type,
      amount: Number(fallbackExpense.amount),
      description: fallbackExpense.description || null,
      receipt_url: receiptUrl,
      status: fallbackExpense.status || 'pending',
      reimbursed_at: fallbackExpense.reimbursed_at || null,
      reimbursed_by: fallbackExpense.reimbursed_by || null,
      wallet_transaction_id: fallbackExpense.wallet_transaction_id || null,
      created_at: fallbackExpense.created_at,
      trip_number: fullTrip.trip_number || `TRP-${fullTrip.id}`,
      order_id: fullTrip.order_id,
      order_number: fullTrip.order_number,
      company_id: fullTrip.company_id,
      company_name: fullTrip.company_name || fullTrip.company_snapshot?.name || null,
      company_phone: fullTrip.company_phone || fullTrip.company_snapshot?.phone || null,
      company_email: fullTrip.company_email || fullTrip.company_snapshot?.email || null,
      company_address: fullTrip.company_address || fullTrip.company_snapshot?.address || null,
      driver_id: fullTrip.driver_id,
      driver_name: fullTrip.driver_name || fullTrip.driver_snapshot?.name || null,
      driver_phone: fullTrip.driver_phone || fullTrip.driver_snapshot?.phone || null,
      driver_license_number: fullTrip.driver_license_number || fullTrip.driver_snapshot?.license_number || null,
      driver_address: fullTrip.driver_address || fullTrip.driver_snapshot?.address || null,
      pickup_location: fullTrip.pickup_location,
      drop_location: fullTrip.drop_location,
      vehicle_type: fullTrip.vehicle_type,
      scheduled_at: fullTrip.scheduled_at,
      trip_status: fullTrip.status,
      // Compatibility fields
      category: fallbackExpense.expense_type.toUpperCase(),
      date: fallbackExpense.created_at,
      receiptUrl: receiptUrl || undefined,
      tripId: fallbackExpense.trip_id,
      driverName: fullTrip.driver_name || fullTrip.driver_snapshot?.name || undefined,
    };
  }

  /**
   * 1-Click Admin Wallet Reimbursement
   * Endpoint: POST /api/v1/admin/expenses/:id/reimburse
   */
  async reimburse(id: number | string): Promise<{ expense: AdminExpense; transaction: any }> {
    const res = await apiClient.post<ApiResponse<{ expense: AdminExpense; transaction: any }>>(
      `/admin/expenses/${id}/reimburse`,
      {}
    );
    if (res && typeof res === 'object' && 'data' in res) {
      return (res as any).data;
    }
    return res as any;
  }

  /**
   * Fetch all expenses logged for a specific trip.
   * Endpoint: GET /api/v1/admin/expenses/trip/:tripId
   */
  async getByTripId(tripId: number | string): Promise<BackendTripExpense[]> {
    const res = await apiClient.get<ApiResponse<BackendTripExpense[]> | BackendTripExpense[]>(
      `/admin/expenses/trip/${tripId}`
    );
    if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) {
      return res.data;
    }
    if (Array.isArray(res)) {
      return res;
    }
    return [];
  }
}

export const expensesApi = new ExpensesApi();

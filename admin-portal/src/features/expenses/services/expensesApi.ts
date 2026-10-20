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
  created_at: string;
}

export class ExpensesApi {
  // Cache of expense ID -> trip ID to avoid redundant scans
  private expenseTripMap = new Map<number, number>();

  /**
   * Fetch all operational expenses across all trips.
   * Leverages verified backend endpoints:
   * 1. GET /api/v1/admin/trips
   * 2. GET /api/v1/admin/expenses/trip/:tripId
   */
  async getAll(): Promise<AdminExpense[]> {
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
   * Resolves the associated trip via GET /api/v1/admin/trips/:id,
   * which provides presigned view URLs for the receipt document.
   */
  async getById(id: number | string): Promise<AdminExpense> {
    const numId = Number(id);
    if (isNaN(numId) || numId <= 0) {
      throw new Error('Expense not found');
    }

    let targetTripId: number | null = this.expenseTripMap.get(numId) ?? null;
    let fallbackExpense: BackendTripExpense | null = null;

    if (!targetTripId) {
      // Direct access or cache miss: search trips concurrently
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

    // Retrieve full trip details which generates presigned view URLs for receipts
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

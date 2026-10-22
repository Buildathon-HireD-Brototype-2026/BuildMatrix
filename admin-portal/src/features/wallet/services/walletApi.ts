import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { DriverWalletSummary, WalletTransaction } from '../types';

export interface DriverOption {
  id: number;
  name: string;
  phone?: string;
  license_number?: string;
  status?: string;
}

export class WalletApi {
  /**
   * Fetches driver wallet summary (balance, totals, metadata)
   * Primary: GET /api/v1/admin/drivers/:driverId/wallet
   * Fallback: GET /api/v1/admin/wallet/driver/:driverId
   */
  async getDriverWallet(driverId: number | string): Promise<DriverWalletSummary> {
    try {
      const res = await apiClient.get<ApiResponse<any> | any>(`/admin/drivers/${driverId}/wallet`);
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      if (raw && typeof raw === 'object' && (raw.id || raw.driver_id)) {
        return this.normalizeWallet(raw, Number(driverId));
      }
    } catch (err: any) {
      console.warn(`[WalletApi] Primary route /admin/drivers/${driverId}/wallet failed, trying fallback:`, err?.message);
    }

    // Fallback lookup
    const fallbackRes = await apiClient.get<ApiResponse<any> | any>(`/admin/wallet/driver/${driverId}`);
    const rawFallback = fallbackRes && typeof fallbackRes === 'object' && 'data' in fallbackRes && fallbackRes.data ? fallbackRes.data : fallbackRes;
    const walletObj = rawFallback?.wallet || rawFallback;
    return this.normalizeWallet(walletObj, Number(driverId));
  }

  /**
   * Fetches driver wallet transaction history ledger
   * Primary: GET /api/v1/admin/drivers/:driverId/wallet/transactions
   * Fallback: GET /api/v1/admin/wallet/driver/:driverId (extract transactions)
   */
  async getDriverTransactions(driverId: number | string): Promise<WalletTransaction[]> {
    try {
      const res = await apiClient.get<ApiResponse<any[]> | any[]>(`/admin/drivers/${driverId}/wallet/transactions`);
      const raw = res && typeof res === 'object' && 'data' in res && Array.isArray(res.data) ? res.data : Array.isArray(res) ? res : [];
      if (Array.isArray(raw)) {
        return raw.map((tx) => this.normalizeTransaction(tx));
      }
    } catch (err: any) {
      console.warn(`[WalletApi] Primary route /admin/drivers/${driverId}/wallet/transactions failed, trying fallback:`, err?.message);
    }

    // Fallback extraction from wallet bundle
    try {
      const fallbackRes = await apiClient.get<ApiResponse<any> | any>(`/admin/wallet/driver/${driverId}`);
      const rawFallback = fallbackRes && typeof fallbackRes === 'object' && 'data' in fallbackRes && fallbackRes.data ? fallbackRes.data : fallbackRes;
      const txs = Array.isArray(rawFallback?.transactions) ? rawFallback.transactions : [];
      return txs.map((tx: any) => this.normalizeTransaction(tx));
    } catch {
      return [];
    }
  }

  /**
   * Fetches registered drivers list to populate driver selector dropdown
   */
  async getDriversList(): Promise<DriverOption[]> {
    try {
      const res = await apiClient.get<ApiResponse<any> | any>('/admin/drivers');
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      const driversArr: any[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.drivers)
        ? raw.drivers
        : Array.isArray(raw?.items)
        ? raw.items
        : [];

      return driversArr.map((d: any) => ({
        id: Number(d.id || d.driver_id),
        name: d.name || d.user_name || `Driver #${d.id}`,
        phone: d.phone || d.mobile || '',
        license_number: d.license_number || '',
        status: d.status || 'active',
      }));
    } catch (err) {
      console.warn('[WalletApi] Failed to load drivers list for selector:', err);
      return [];
    }
  }

  private normalizeWallet(raw: any, fallbackDriverId: number): DriverWalletSummary {
    const balance = Number(raw.balance) || 0;
    const totalCredits = raw.total_credits !== undefined && raw.total_credits !== null ? Number(raw.total_credits) : balance;
    const totalDebits = raw.total_debits !== undefined && raw.total_debits !== null ? Number(raw.total_debits) : 0;

    return {
      id: Number(raw.id || fallbackDriverId),
      driver_id: Number(raw.driver_id || fallbackDriverId),
      balance,
      currency: raw.currency || 'INR',
      status: (raw.status || 'active').toLowerCase(),
      created_at: raw.created_at || new Date().toISOString(),
      updated_at: raw.updated_at || raw.created_at || new Date().toISOString(),
      driver_name: raw.driver_name || `Driver #${raw.driver_id || fallbackDriverId}`,
      driver_phone: raw.driver_phone || null,
      driver_email: raw.driver_email || null,
      license_number: raw.license_number || null,
      total_credits: totalCredits,
      total_debits: totalDebits,
      transactions_count: Number(raw.transactions_count) || 0,
    };
  }

  private normalizeTransaction(raw: any): WalletTransaction {
    const rawType = String(raw.transaction_type || raw.type || 'credit').toLowerCase();
    const type = rawType.includes('debit') ? 'debit' : 'credit';
    const amount = Number(raw.amount) || 0;
    const balanceAfter = raw.balance_after !== undefined && raw.balance_after !== null ? Number(raw.balance_after) : null;

    return {
      id: Number(raw.id),
      wallet_id: Number(raw.wallet_id),
      trip_id: raw.trip_id ? Number(raw.trip_id) : null,
      trip_number: raw.trip_number || (raw.trip_id ? `TRP-${raw.trip_id}` : null),
      transaction_type: type,
      amount,
      balance_after: balanceAfter,
      reference_id: raw.reference_id || raw.reference || null,
      description: raw.description || (type === 'credit' ? 'Trip earnings disbursement' : 'Payout withdrawal'),
      created_at: raw.created_at || new Date().toISOString(),
    };
  }
}

export const walletApi = new WalletApi();

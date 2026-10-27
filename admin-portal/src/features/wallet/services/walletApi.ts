import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import {
  DriverWalletSummary,
  WalletTransaction,
  DriverWalletListItem,
  AdminCreditWalletPayload,
  AdminAdjustWalletPayload,
} from '../types';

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
   * Fetches driver wallets directory with live balance, credits, and debits
   * Primary: GET /api/v1/admin/wallet/drivers
   * Fallback: GET /api/v1/admin/drivers (converts to DriverWalletListItem with 0 defaults)
   */
  async getDriverWalletsList(params?: { status?: string; search?: string }): Promise<DriverWalletListItem[]> {
    const queryParams: Record<string, string | undefined> = {
      status: params?.status && params.status !== 'all' ? params.status : undefined,
      search: params?.search?.trim() ? params.search.trim() : undefined,
    };

    try {
      const res = await apiClient.get<ApiResponse<any[]> | any>('/admin/wallet/drivers', queryParams);
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.drivers) ? raw.drivers : [];
      if (Array.isArray(list) && list.length > 0) {
        return list.map((item) => this.normalizeDriverWalletItem(item));
      }
    } catch (err: any) {
      console.warn('[WalletApi] Primary /admin/wallet/drivers failed, falling back to /admin/drivers:', err?.message);
    }

    // Fallback to /admin/drivers
    try {
      const res = await apiClient.get<ApiResponse<any> | any>('/admin/drivers', queryParams);
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      const driversArr: any[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.drivers)
        ? raw.drivers
        : Array.isArray(raw?.items)
        ? raw.items
        : [];

      return driversArr.map((d) => this.normalizeDriverWalletItem(d));
    } catch (fallbackErr) {
      console.error('[WalletApi] Failed to load drivers list from all endpoints:', fallbackErr);
      return [];
    }
  }

  /**
   * Submits an administrative manual credit or debit adjustment to a driver's wallet.
   * Records caller provenance, adjustment category, and audit reason in the immutable ledger.
   */
  async adjustDriverWallet(payload: AdminAdjustWalletPayload): Promise<WalletTransaction> {
    const endpoint = payload.type === 'debit' ? '/admin/wallet/debit' : '/admin/wallet/credit';
    try {
      const res = await apiClient.post<ApiResponse<any> | any>(endpoint, payload);
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      return this.normalizeTransaction(raw);
    } catch (err: any) {
      // Fallback to /admin/wallet/adjust
      const res = await apiClient.post<ApiResponse<any> | any>('/admin/wallet/adjust', payload);
      const raw = res && typeof res === 'object' && 'data' in res && res.data ? res.data : res;
      return this.normalizeTransaction(raw);
    }
  }

  /**
   * Submits an administrative manual credit adjustment to a driver's wallet.
   */
  async creditDriverWallet(payload: AdminCreditWalletPayload): Promise<WalletTransaction> {
    return this.adjustDriverWallet({ ...payload, type: 'credit' });
  }

  /**
   * Submits an administrative manual debit / deduction to a driver's wallet.
   */
  async debitDriverWallet(payload: AdminAdjustWalletPayload): Promise<WalletTransaction> {
    return this.adjustDriverWallet({ ...payload, type: 'debit' });
  }

  /**
   * Fetches registered drivers list to populate driver selectors
   */
  async getDriversList(): Promise<DriverOption[]> {
    const wallets = await this.getDriverWalletsList();
    return wallets.map((w) => ({
      id: w.id,
      name: w.name,
      phone: w.phone || undefined,
      license_number: w.license_number || undefined,
      status: w.status,
    }));
  }

  normalizeDriverWalletItem(raw: any): DriverWalletListItem {
    const id = Number(raw.id || raw.driver_id);
    const balance = Number(raw.balance) || 0;
    const totalCredits = raw.total_credits !== undefined && raw.total_credits !== null ? Number(raw.total_credits) : balance;
    const totalDebits = raw.total_debits !== undefined && raw.total_debits !== null ? Number(raw.total_debits) : 0;

    return {
      id,
      driver_id: id,
      user_id: raw.user_id ? Number(raw.user_id) : undefined,
      name: raw.name || raw.user_name || `Driver #${id}`,
      phone: raw.phone || raw.mobile || null,
      email: raw.email || null,
      license_number: raw.license_number || null,
      status: (raw.status || 'active').toLowerCase(),
      wallet_id: raw.wallet_id ? Number(raw.wallet_id) : null,
      balance: Math.round(balance * 100) / 100,
      currency: raw.currency || 'INR',
      total_credits: Math.round(totalCredits * 100) / 100,
      total_debits: Math.round(totalDebits * 100) / 100,
      transactions_count: Number(raw.transactions_count) || 0,
    };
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

  public normalizeTransaction(raw: any): WalletTransaction {
    const rawType = String(raw.transaction_type || raw.type || 'credit').toLowerCase();
    const type = rawType.includes('debit') ? 'debit' : 'credit';
    const amount = Number(raw.amount) || 0;
    const balanceAfter = raw.balance_after !== undefined && raw.balance_after !== null ? Number(raw.balance_after) : null;
    const previousBalance = raw.previous_balance !== undefined && raw.previous_balance !== null
      ? Number(raw.previous_balance)
      : balanceAfter !== null
      ? type === 'credit' ? balanceAfter - amount : balanceAfter + amount
      : null;

    const isManual = Boolean(
      raw.is_manual_adjustment ||
      raw.isManual ||
      raw.created_by ||
      raw.adjustment_category ||
      raw.audit_notes
    );

    return {
      id: Number(raw.id),
      wallet_id: Number(raw.wallet_id),
      trip_id: raw.trip_id ? Number(raw.trip_id) : null,
      trip_number: raw.trip_number || (raw.trip_id ? `TRP-${raw.trip_id}` : null),
      transaction_type: type,
      amount,
      previous_balance: previousBalance !== null ? Math.round(previousBalance * 100) / 100 : null,
      balance_after: balanceAfter !== null ? Math.round(balanceAfter * 100) / 100 : null,
      reference_id: raw.reference_id || raw.reference || null,
      description: raw.description || (type === 'credit' ? 'Trip earnings disbursement' : 'Payout withdrawal'),
      created_at: raw.created_at || new Date().toISOString(),
      // Governance audit provenance
      is_manual_adjustment: isManual,
      created_by: raw.created_by ? Number(raw.created_by) : null,
      created_by_name: raw.created_by_name || raw.creator_name || null,
      created_by_email: raw.created_by_email || raw.creator_email || null,
      adjustment_category: raw.adjustment_category || raw.category || (isManual ? 'Administrative Adjustment' : null),
      audit_notes: raw.audit_notes || raw.reason || null,
      ip_address: raw.ip_address || null,
      user_agent: raw.user_agent || null,
    };
  }
}

export const walletApi = new WalletApi();

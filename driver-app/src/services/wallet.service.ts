import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";

export interface WalletTransactionItem {
  id: number;
  wallet_id: number;
  trip_id?: number | null;
  trip_number?: string | null;
  transaction_type: "credit" | "debit";
  amount: number | string;
  balance_after: number | string;
  reference_id?: string | null;
  description?: string | null;
  created_at: string;
}

export interface DriverWalletData {
  wallet: {
    id: number;
    driver_id: number;
    balance: number | string;
    currency: string;
    status: string;
    created_at: string;
    updated_at: string;
  };
  transactions: WalletTransactionItem[];
}

export interface WalletResponse {
  message: string;
  data: DriverWalletData;
}

export interface WalletTransactionsResponse {
  message: string;
  data: WalletTransactionItem[];
}

/**
 * Fetch wallet balance and transaction history for the authenticated driver.
 * Endpoint: GET /api/v1/driver/wallet
 */
export const getDriverWallet = async (): Promise<WalletResponse> => {
  const response = await api.get<WalletResponse>(ENDPOINTS.WALLET.BALANCE);
  return response.data;
};

/**
 * Fetch wallet transactions for the authenticated driver.
 * Endpoint: GET /api/v1/driver/wallet/transactions
 */
export const getDriverWalletTransactions = async (): Promise<WalletTransactionsResponse> => {
  const response = await api.get<WalletTransactionsResponse>(
    ENDPOINTS.WALLET.TRANSACTIONS
  );
  return response.data;
};

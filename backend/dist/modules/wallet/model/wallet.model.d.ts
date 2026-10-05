export interface Wallet {
    id: number;
    driver_id: number;
    balance: number;
    created_at: Date;
    updated_at: Date;
}
export interface WalletTransaction {
    id: number;
    wallet_id: number;
    trip_id?: number | null;
    transaction_type: 'credit' | 'debit';
    amount: number;
    description?: string;
    created_at: Date;
}

import { Wallet, WalletTransaction } from '../model/wallet.model';
export declare class WalletRepository {
    findByDriverId(driverId: number): Promise<Wallet | null>;
    findTransactions(walletId: number): Promise<WalletTransaction[]>;
    addTransaction(walletId: number, type: 'credit' | 'debit', amount: number, description?: string, tripId?: number): Promise<WalletTransaction>;
}

import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Wallet, WalletTransaction } from '../model/wallet.model';

@Injectable()
export class WalletRepository {
  async findByDriverId(driverId: number): Promise<Wallet | null> {
    const res = await pool.query<Wallet>('SELECT * FROM wallets WHERE driver_id = $1', [driverId]);
    if (res.rows[0]) return res.rows[0];

    // Auto-create wallet if not exists
    const createRes = await pool.query<Wallet>(
      'INSERT INTO wallets (driver_id, balance) VALUES ($1, 0.00) RETURNING *',
      [driverId],
    );
    return createRes.rows[0];
  }

  async findTransactions(walletId: number): Promise<WalletTransaction[]> {
    const res = await pool.query<WalletTransaction>(
      'SELECT * FROM wallet_transactions WHERE wallet_id = $1 ORDER BY id DESC',
      [walletId],
    );
    return res.rows;
  }

  async addTransaction(
    walletId: number,
    type: 'credit' | 'debit',
    amount: number,
    description?: string,
    tripId?: number,
  ): Promise<WalletTransaction> {
    const query = `
      INSERT INTO wallet_transactions (wallet_id, trip_id, transaction_type, amount, description)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const res = await pool.query<WalletTransaction>(query, [
      walletId,
      tripId || null,
      type,
      amount,
      description || null,
    ]);

    // Update wallet balance
    const balanceChange = type === 'credit' ? amount : -amount;
    await pool.query(
      'UPDATE wallets SET balance = balance + $1, updated_at = NOW() WHERE id = $2',
      [balanceChange, walletId],
    );

    return res.rows[0];
  }
}

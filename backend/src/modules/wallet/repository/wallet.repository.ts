import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Wallet, WalletTransaction } from '../model/wallet.model';

@Injectable()
export class WalletRepository {
  async findByDriverId(driverId: number): Promise<Wallet | null> {
    const res = await pool.query<Wallet>(
      `SELECT w.*,
              u.name AS driver_name,
              u.phone AS driver_phone,
              u.email AS driver_email,
              d.license_number
         FROM wallets w
         LEFT JOIN drivers d ON w.driver_id = d.id
         LEFT JOIN users u ON d.user_id = u.id
        WHERE w.driver_id = $1`,
      [driverId],
    );
    if (res.rows[0]) return res.rows[0];

    // Auto-create wallet if not exists
    const createRes = await pool.query<Wallet>(
      'INSERT INTO wallets (driver_id, balance, currency, status) VALUES ($1, 0.00, \'INR\', \'active\') RETURNING *',
      [driverId],
    );
    const created = createRes.rows[0];
    if (!created) return null;

    const enriched = await pool.query<Wallet>(
      `SELECT w.*,
              u.name AS driver_name,
              u.phone AS driver_phone,
              u.email AS driver_email,
              d.license_number
         FROM wallets w
         LEFT JOIN drivers d ON w.driver_id = d.id
         LEFT JOIN users u ON d.user_id = u.id
        WHERE w.id = $1`,
      [created.id],
    );
    return enriched.rows[0] || created;
  }

  async findByCompanyId(companyId: number): Promise<Wallet | null> {
    const res = await pool.query<Wallet>('SELECT * FROM wallets WHERE company_id = $1', [companyId]);
    if (res.rows[0]) return res.rows[0];

    // Auto-create company wallet if not exists
    const createRes = await pool.query<Wallet>(
      'INSERT INTO wallets (company_id, balance, currency, status) VALUES ($1, 0.00, \'INR\', \'active\') RETURNING *',
      [companyId],
    );
    return createRes.rows[0];
  }

  async checkDriverExists(driverId: number): Promise<boolean> {
    const res = await pool.query('SELECT id FROM drivers WHERE id = $1', [driverId]);
    return res.rows.length > 0;
  }

  async findDriverIdByUserId(userId: number): Promise<number | null> {
    const res = await pool.query('SELECT id FROM drivers WHERE user_id = $1', [userId]);
    return res.rows[0]?.id ? Number(res.rows[0].id) : null;
  }

  async findTransactions(walletId: number): Promise<WalletTransaction[]> {
    const res = await pool.query<WalletTransaction>(
      `SELECT wt.*, t.trip_number
         FROM wallet_transactions wt
         LEFT JOIN trips t ON wt.trip_id = t.id
        WHERE wt.wallet_id = $1
        ORDER BY wt.id DESC`,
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
    referenceId?: string,
  ): Promise<WalletTransaction> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Lock wallet row for atomic update
      const walletRes = await client.query<Wallet>(
        'SELECT * FROM wallets WHERE id = $1 FOR UPDATE',
        [walletId],
      );
      if (!walletRes.rows[0]) {
        throw new Error(`Wallet with ID ${walletId} not found`);
      }

      const currentBalance = Number(walletRes.rows[0].balance);
      const newBalance = type === 'credit' ? currentBalance + amount : currentBalance - amount;

      if (type === 'debit' && newBalance < 0) {
        throw new Error('Insufficient wallet balance');
      }

      // Update wallet balance
      await client.query(
        'UPDATE wallets SET balance = $1, updated_at = NOW() WHERE id = $2',
        [newBalance, walletId],
      );

      // Record transaction with balance_after
      const txQuery = `
        INSERT INTO wallet_transactions (wallet_id, trip_id, transaction_type, amount, balance_after, reference_id, description)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `;
      const txRes = await client.query<WalletTransaction>(txQuery, [
        walletId,
        tripId || null,
        type,
        amount,
        newBalance,
        referenceId || null,
        description || null,
      ]);

      await client.query('COMMIT');
      return txRes.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

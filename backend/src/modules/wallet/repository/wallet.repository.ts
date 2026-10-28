import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';
import { pool } from '../../../shared/database/pool';
import { Wallet, WalletTransaction, DriverWalletListItem } from '../model/wallet.model';

export interface TransactionAuditOptions {
  isManual?: boolean;
  createdBy?: number | null;
  category?: string | null;
  auditNotes?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class WalletRepository {
  async findByDriverId(driverId: number, client?: PoolClient): Promise<Wallet | null> {
    const runner = client || pool;
    const res = await runner.query<Wallet>(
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
    const createRes = await runner.query<Wallet>(
      'INSERT INTO wallets (driver_id, balance, currency, status) VALUES ($1, 0.00, \'INR\', \'active\') RETURNING *',
      [driverId],
    );
    const created = createRes.rows[0];
    if (!created) return null;

    const enriched = await runner.query<Wallet>(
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
      `SELECT wt.*, t.trip_number,
              u.name AS created_by_name,
              u.email AS created_by_email
         FROM wallet_transactions wt
         LEFT JOIN trips t ON wt.trip_id = t.id
         LEFT JOIN users u ON wt.created_by = u.id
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
    externalClient?: PoolClient,
    auditOpts?: TransactionAuditOptions,
  ): Promise<WalletTransaction> {
    const isManual = Boolean(auditOpts?.isManual);
    const createdBy = auditOpts?.createdBy || null;
    const category = auditOpts?.category || null;
    const auditNotes = auditOpts?.auditNotes || null;
    const ipAddress = auditOpts?.ipAddress || null;
    const userAgent = auditOpts?.userAgent || null;

    if (externalClient) {
      // Execute within caller's provided managed transaction
      // Only deduplicate standard automatic trip payout credits (do not block manual adjustments or categorized expense claims)
      if (tripId && type === 'credit' && !isManual && !category) {
        const existingTx = await externalClient.query<WalletTransaction>(
          'SELECT * FROM wallet_transactions WHERE wallet_id = $1 AND trip_id = $2 AND transaction_type = $3',
          [walletId, tripId, 'credit'],
        );
        if (existingTx.rows.length > 0) {
          return existingTx.rows[0];
        }
      }

      // Lock wallet row for atomic update
      const walletRes = await externalClient.query<Wallet>(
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
      await externalClient.query(
        'UPDATE wallets SET balance = $1, updated_at = NOW() WHERE id = $2',
        [newBalance, walletId],
      );

      // Record transaction with balance_after and previous_balance
      const txQuery = `
        INSERT INTO wallet_transactions (
          wallet_id, trip_id, transaction_type, amount, previous_balance, balance_after,
          reference_id, description, is_manual_adjustment, created_by,
          adjustment_category, audit_notes, ip_address, user_agent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *
      `;
      const txRes = await externalClient.query<WalletTransaction>(txQuery, [
        walletId,
        tripId || null,
        type,
        amount,
        currentBalance,
        newBalance,
        referenceId || null,
        description || null,
        isManual,
        createdBy,
        category,
        auditNotes,
        ipAddress,
        userAgent,
      ]);

      const inserted = txRes.rows[0];
      if (createdBy && inserted) {
        const userRes = await externalClient.query('SELECT name, email FROM users WHERE id = $1', [createdBy]);
        if (userRes.rows[0]) {
          inserted.created_by_name = userRes.rows[0].name;
          inserted.created_by_email = userRes.rows[0].email;
        }
      }

      return inserted;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Check if this trip credit has already been processed to prevent duplicate crediting
      // Only deduplicate standard automatic trip payout credits (do not block manual adjustments or categorized expense claims)
      if (tripId && type === 'credit' && !isManual && !category) {
        const existingTx = await client.query<WalletTransaction>(
          'SELECT * FROM wallet_transactions WHERE wallet_id = $1 AND trip_id = $2 AND transaction_type = $3',
          [walletId, tripId, 'credit'],
        );
        if (existingTx.rows.length > 0) {
          await client.query('COMMIT');
          return existingTx.rows[0];
        }
      }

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

      // Record transaction with balance_after and previous_balance
      const txQuery = `
        INSERT INTO wallet_transactions (
          wallet_id, trip_id, transaction_type, amount, previous_balance, balance_after,
          reference_id, description, is_manual_adjustment, created_by,
          adjustment_category, audit_notes, ip_address, user_agent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *
      `;
      const txRes = await client.query<WalletTransaction>(txQuery, [
        walletId,
        tripId || null,
        type,
        amount,
        currentBalance,
        newBalance,
        referenceId || null,
        description || null,
        isManual,
        createdBy,
        category,
        auditNotes,
        ipAddress,
        userAgent,
      ]);

      const inserted = txRes.rows[0];
      if (createdBy && inserted) {
        const userRes = await client.query('SELECT name, email FROM users WHERE id = $1', [createdBy]);
        if (userRes.rows[0]) {
          inserted.created_by_name = userRes.rows[0].name;
          inserted.created_by_email = userRes.rows[0].email;
        }
      }

      await client.query('COMMIT');
      return inserted;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async addTransactionWithClient(
    client: PoolClient,
    walletId: number,
    type: 'credit' | 'debit',
    amount: number,
    description?: string,
    tripId?: number,
    referenceId?: string,
    auditOpts?: TransactionAuditOptions,
  ): Promise<WalletTransaction> {
    return this.addTransaction(walletId, type, amount, description, tripId, referenceId, client, auditOpts);
  }

  async findAllDriverWallets(status?: string, search?: string): Promise<DriverWalletListItem[]> {
    let query = `
      SELECT 
        d.id,
        d.id AS driver_id,
        d.user_id,
        d.license_number,
        d.status,
        u.name,
        u.phone,
        u.email,
        w.id AS wallet_id,
        COALESCE(w.balance, 0.00) AS balance,
        COALESCE(w.currency, 'INR') AS currency,
        COALESCE(SUM(CASE WHEN wt.transaction_type = 'credit' THEN wt.amount ELSE 0 END), 0.00) AS total_credits,
        COALESCE(SUM(CASE WHEN wt.transaction_type = 'debit' THEN wt.amount ELSE 0 END), 0.00) AS total_debits,
        COUNT(wt.id) AS transactions_count
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      LEFT JOIN wallets w ON w.driver_id = d.id
      LEFT JOIN wallet_transactions wt ON wt.wallet_id = w.id
    `;

    const whereClauses: string[] = [];
    const params: any[] = [];

    if (status && status !== 'all') {
      if (status === 'blocked') {
        whereClauses.push(`(d.status = 'blocked' OR d.status = 'suspended' OR u.status = 'blocked' OR u.status = 'suspended')`);
      } else {
        params.push(status);
        whereClauses.push(`d.status = $${params.length}`);
      }
    }

    if (search && search.trim() !== '') {
      params.push(`%${search.trim().toLowerCase()}%`);
      const pIdx = params.length;
      whereClauses.push(`(LOWER(u.name) LIKE $${pIdx} OR u.phone LIKE $${pIdx} OR LOWER(COALESCE(u.email, '')) LIKE $${pIdx} OR LOWER(COALESCE(d.license_number, '')) LIKE $${pIdx} OR CAST(d.id AS TEXT) LIKE $${pIdx})`);
    }

    if (whereClauses.length > 0) {
      query += ` WHERE ${whereClauses.join(' AND ')}`;
    }

    query += `
      GROUP BY d.id, d.user_id, d.license_number, d.status, u.name, u.phone, u.email, w.id, w.balance, w.currency
      ORDER BY d.id ASC
    `;

    const res = await pool.query(query, params);
    const rows = Array.isArray(res?.rows) ? res.rows : [];
    return rows.map((row: any) => ({
      id: Number(row.id),
      driver_id: Number(row.driver_id || row.id),
      user_id: Number(row.user_id),
      name: row.name || `Driver #${row.id}`,
      phone: row.phone || '',
      email: row.email || null,
      license_number: row.license_number || null,
      status: row.status || 'active',
      wallet_id: row.wallet_id ? Number(row.wallet_id) : null,
      balance: Math.round((Number(row.balance) || 0) * 100) / 100,
      currency: row.currency || 'INR',
      total_credits: Math.round((Number(row.total_credits) || 0) * 100) / 100,
      total_debits: Math.round((Number(row.total_debits) || 0) * 100) / 100,
      transactions_count: Number(row.transactions_count) || 0,
    }));
  }
}

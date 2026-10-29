import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PoolClient } from 'pg';
import { pool } from '../../../shared/database/pool';
import { TripExpense, Expense } from '../model/expenses.model';
import { ERROR_CODES } from '../../../shared/constants/messages';

const ENRICHED_EXPENSE_SELECT = `
  SELECT 
    te.id,
    te.trip_id,
    te.expense_type,
    te.amount,
    te.description,
    te.receipt_url,
    te.status,
    te.reimbursed_at,
    te.reimbursed_by,
    te.wallet_transaction_id,
    te.created_at,
    t.trip_number,
    t.order_id,
    o.order_number,
    o.company_id,
    COALESCE(t.company_name, c.name) AS company_name,
    COALESCE(t.company_phone, c.phone) AS company_phone,
    COALESCE(t.company_email, c.email) AS company_email,
    COALESCE(t.company_address, c.address) AS company_address,
    t.driver_id,
    COALESCE(t.driver_name, u.name) AS driver_name,
    COALESCE(t.driver_phone, u.phone) AS driver_phone,
    COALESCE(t.driver_license_number, d.license_number) AS driver_license_number,
    COALESCE(t.driver_address, d.address) AS driver_address,
    o.pickup_location,
    o.drop_location,
    o.vehicle_type,
    CASE 
      WHEN o.requested_date IS NOT NULL AND o.requested_time IS NOT NULL 
      THEN (o.requested_date::text || ' ' || o.requested_time::text)
      ELSE NULL 
    END AS scheduled_at,
    t.status AS trip_status
  FROM trip_expenses te
  JOIN trips t ON t.id = te.trip_id
  LEFT JOIN orders o ON o.id = t.order_id
  LEFT JOIN companies c ON c.id = o.company_id
  LEFT JOIN drivers d ON d.id = t.driver_id
  LEFT JOIN users u ON u.id = d.user_id
`;

@Injectable()
export class ExpensesRepository {
  async findByTripId(tripId: number): Promise<TripExpense[]> {
    const res = await pool.query<TripExpense>(
      'SELECT * FROM trip_expenses WHERE trip_id = $1 ORDER BY id DESC',
      [tripId],
    );
    return res.rows;
  }

  async findById(id: number): Promise<TripExpense | null> {
    const res = await pool.query<TripExpense>(
      `${ENRICHED_EXPENSE_SELECT} WHERE te.id = $1`,
      [id],
    );
    return res.rows[0] || null;
  }

  async findAllWithDetails(): Promise<TripExpense[]> {
    const res = await pool.query<TripExpense>(
      `${ENRICHED_EXPENSE_SELECT} ORDER BY te.id DESC`,
    );
    return res.rows;
  }

  async findByDriverId(driverId: number): Promise<TripExpense[]> {
    const res = await pool.query<TripExpense>(
      `${ENRICHED_EXPENSE_SELECT} WHERE t.driver_id = $1 ORDER BY te.id DESC`,
      [driverId],
    );
    return res.rows;
  }

  async findDriverIdByUserId(userId: number): Promise<number | null> {
    const res = await pool.query<{ id: number }>(
      'SELECT id FROM drivers WHERE user_id = $1 LIMIT 1',
      [userId],
    );
    return res.rows[0]?.id ? Number(res.rows[0].id) : null;
  }

  async create(data: Partial<TripExpense>): Promise<TripExpense> {
    const query = `
      INSERT INTO trip_expenses (trip_id, expense_type, amount, description, receipt_url, status)
      VALUES ($1, $2, $3, $4, $5, 'pending')
      RETURNING *
    `;
    const res = await pool.query<TripExpense>(query, [
      data.trip_id,
      data.expense_type,
      data.amount,
      data.description || null,
      data.receipt_url || null,
    ]);
    return res.rows[0];
  }

  async reimburseAtomic(
    expenseId: number,
    adminUser: { id: number; name?: string; email?: string },
    auditMeta?: { ipAddress?: string; userAgent?: string },
  ): Promise<{ expense: TripExpense; transaction: any }> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Lock expense row for update
      const expRes = await client.query<TripExpense>(
        'SELECT * FROM trip_expenses WHERE id = $1 FOR UPDATE',
        [expenseId],
      );
      const expense = expRes.rows[0];
      if (!expense) {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: `Expense claim #${expenseId} not found.`,
        });
      }

      if (expense.status === 'reimbursed') {
        throw new BadRequestException({
          code: ERROR_CODES.ALREADY_REIMBURSED,
          message: `Expense claim #${expenseId} has already been reimbursed to the driver's wallet.`,
        });
      }

      // 2. Fetch associated trip and driver
      const tripRes = await client.query<{ driver_id: number; trip_number: string }>(
        'SELECT driver_id, trip_number FROM trips WHERE id = $1',
        [expense.trip_id],
      );
      const trip = tripRes.rows[0];
      if (!trip || !trip.driver_id) {
        throw new BadRequestException({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: `Cannot reimburse expense #${expenseId}: No driver is assigned to Trip #${expense.trip_id}.`,
        });
      }

      const driverId = Number(trip.driver_id);
      const amount = Number(expense.amount);

      // 3. Lock driver wallet
      const walletRes = await client.query<{ id: number; balance: number }>(
        'SELECT id, balance FROM wallets WHERE driver_id = $1 FOR UPDATE',
        [driverId],
      );
      const wallet = walletRes.rows[0];
      if (!wallet) {
        throw new BadRequestException({
          code: ERROR_CODES.NOT_FOUND,
          message: `Driver wallet not found for driver #${driverId}.`,
        });
      }

      const currentBalance = Number(wallet.balance) || 0;
      const newBalance = Math.round((currentBalance + amount) * 100) / 100;

      // 4. Update wallet balance
      await client.query(
        'UPDATE wallets SET balance = $1, updated_at = NOW() WHERE id = $2',
        [newBalance, wallet.id],
      );

      // 5. Create credit wallet_transaction record
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const referenceId = `EXP-REIMB-${expense.id}-${dateStr}`;
      const description = `Reimbursement for ${expense.expense_type} expense (#EXP-${expense.id}) on Trip #${trip.trip_number || expense.trip_id}`;

      const txInsert = `
        INSERT INTO wallet_transactions (
          wallet_id, trip_id, transaction_type, amount, previous_balance, balance_after,
          reference_id, description, is_manual_adjustment, created_by,
          adjustment_category, audit_notes, ip_address, user_agent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *
      `;
      const txRes = await client.query(txInsert, [
        wallet.id,
        expense.trip_id,
        'credit',
        amount,
        currentBalance,
        newBalance,
        referenceId,
        description,
        true,
        adminUser.id ? Number(adminUser.id) : null,
        'Toll / Fuel Reimbursement',
        `1-click Admin Reimbursement for expense claim #${expense.id}`,
        auditMeta?.ipAddress || null,
        auditMeta?.userAgent || null,
      ]);
      const transaction = txRes.rows[0];
      if (transaction) {
        transaction.created_by_name = adminUser.name || 'Administrator';
        transaction.created_by_email = adminUser.email;
        transaction.trip_number = trip.trip_number;
      }

      // 6. Update trip_expenses to reimbursed
      await client.query(
        `UPDATE trip_expenses 
         SET status = 'reimbursed', 
             reimbursed_at = NOW(), 
             reimbursed_by = $1, 
             wallet_transaction_id = $2 
         WHERE id = $3`,
        [adminUser.id ? Number(adminUser.id) : null, transaction.id, expense.id],
      );

      await client.query('COMMIT');

      // 7. Return enriched expense
      const enriched = await this.findById(expense.id);
      return {
        expense: enriched || expense,
        transaction,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async findByCompanyId(companyId: number): Promise<Expense[]> {
    const res = await pool.query<Expense>(
      'SELECT * FROM expenses WHERE company_id = $1 ORDER BY expense_date DESC, id DESC',
      [companyId],
    );
    return res.rows;
  }

  async createCompanyExpense(data: Partial<Expense>): Promise<Expense> {
    const query = `
      INSERT INTO expenses (company_id, category, amount, description, expense_date, payment_method, created_by)
      VALUES ($1, $2, $3, $4, COALESCE($5, CURRENT_DATE), $6, $7)
      RETURNING *
    `;
    const res = await pool.query<Expense>(query, [
      data.company_id,
      data.category,
      data.amount,
      data.description || null,
      data.expense_date || null,
      data.payment_method,
      data.created_by || null,
    ]);
    return res.rows[0];
  }
}

import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { TripExpense, Expense } from '../model/expenses.model';

@Injectable()
export class ExpensesRepository {
  async findByTripId(tripId: number): Promise<TripExpense[]> {
    const res = await pool.query<TripExpense>(
      'SELECT * FROM trip_expenses WHERE trip_id = $1 ORDER BY id DESC',
      [tripId],
    );
    return res.rows;
  }

  async create(data: Partial<TripExpense>): Promise<TripExpense> {
    const query = `
      INSERT INTO trip_expenses (trip_id, expense_type, amount, description, receipt_url)
      VALUES ($1, $2, $3, $4, $5)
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

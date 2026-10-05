import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { TripExpense } from '../model/expenses.model';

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
}

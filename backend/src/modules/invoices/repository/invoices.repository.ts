import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { MonthlyStatement, StatementVerification } from '../model/invoices.model';

@Injectable()
export class InvoicesRepository {
  async findAll(): Promise<MonthlyStatement[]> {
    const res = await pool.query<MonthlyStatement>('SELECT * FROM monthly_statements ORDER BY id DESC');
    return res.rows;
  }

  async findById(id: number): Promise<MonthlyStatement | null> {
    const res = await pool.query<MonthlyStatement>('SELECT * FROM monthly_statements WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async findVerifications(statementId: number): Promise<StatementVerification[]> {
    const res = await pool.query<StatementVerification>(
      'SELECT * FROM statement_verifications WHERE statement_id = $1 ORDER BY id ASC',
      [statementId],
    );
    return res.rows;
  }

  async createStatement(data: Partial<MonthlyStatement>): Promise<MonthlyStatement> {
    const query = `
      INSERT INTO monthly_statements (company_id, month, year, total_trips, total_amount, total_expenses, net_amount, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
      RETURNING *
    `;
    const res = await pool.query<MonthlyStatement>(query, [
      data.company_id,
      data.month,
      data.year,
      data.total_trips || 0,
      data.total_amount || 0.00,
      data.total_expenses || 0.00,
      data.net_amount || 0.00,
    ]);
    return res.rows[0];
  }

  async addVerification(
    statementId: number,
    userId: number,
    status: 'approved' | 'rejected',
    comments?: string,
  ): Promise<StatementVerification> {
    const query = `
      INSERT INTO statement_verifications (statement_id, verified_by, status, comments)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const res = await pool.query<StatementVerification>(query, [
      statementId,
      userId,
      status,
      comments || null,
    ]);
    return res.rows[0];
  }

  async updateStatementStatus(id: number, status: string): Promise<MonthlyStatement | null> {
    const res = await pool.query<MonthlyStatement>(
      'UPDATE monthly_statements SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, id],
    );
    return res.rows[0] || null;
  }
}

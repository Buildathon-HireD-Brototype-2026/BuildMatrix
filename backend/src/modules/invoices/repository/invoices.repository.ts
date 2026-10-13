import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { MonthlyStatement, StatementVerification, Statement, Invoice, InvoiceItem } from '../model/invoices.model';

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

  // BE-004: Statements Schema
  async createCompanyStatement(data: Partial<Statement>): Promise<Statement> {
    const query = `
      INSERT INTO statements (company_id, wallet_id, start_date, end_date, opening_balance, total_credits, total_debits, closing_balance)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const res = await pool.query<Statement>(query, [
      data.company_id,
      data.wallet_id,
      data.start_date,
      data.end_date,
      data.opening_balance || 0,
      data.total_credits || 0,
      data.total_debits || 0,
      data.closing_balance || 0,
    ]);
    return res.rows[0];
  }

  async findStatementsByCompanyId(companyId: number): Promise<Statement[]> {
    const res = await pool.query<Statement>(
      'SELECT * FROM statements WHERE company_id = $1 ORDER BY start_date DESC, id DESC',
      [companyId],
    );
    return res.rows;
  }

  // BE-004: Invoices & Invoice Items Schema
  async createInvoice(data: Partial<Invoice>, items: Partial<InvoiceItem>[] = []): Promise<Invoice> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const invQuery = `
        INSERT INTO invoices (company_id, invoice_number, customer_id, issue_date, due_date, subtotal, tax_amount, discount, total_amount, payment_status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `;
      const invRes = await client.query<Invoice>(invQuery, [
        data.company_id,
        data.invoice_number,
        data.customer_id || null,
        data.issue_date,
        data.due_date,
        data.subtotal || 0,
        data.tax_amount || 0,
        data.discount || 0,
        data.total_amount || 0,
        data.payment_status || 'unpaid',
      ]);
      const invoice = invRes.rows[0];

      const insertedItems: InvoiceItem[] = [];
      for (const item of items) {
        const itemQuery = `
          INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, amount)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING *
        `;
        const itemRes = await client.query<InvoiceItem>(itemQuery, [
          invoice.id,
          item.description,
          item.quantity || 1,
          item.unit_price || 0,
          item.amount || (Number(item.quantity || 1) * Number(item.unit_price || 0)),
        ]);
        insertedItems.push(itemRes.rows[0]);
      }

      await client.query('COMMIT');
      return { ...invoice, items: insertedItems };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async findInvoicesByCompanyId(companyId: number): Promise<Invoice[]> {
    const res = await pool.query<Invoice>(
      'SELECT * FROM invoices WHERE company_id = $1 ORDER BY issue_date DESC, id DESC',
      [companyId],
    );
    return res.rows;
  }

  async findInvoiceById(id: number): Promise<Invoice | null> {
    const res = await pool.query<Invoice>('SELECT * FROM invoices WHERE id = $1', [id]);
    if (!res.rows[0]) return null;

    const itemsRes = await pool.query<InvoiceItem>(
      'SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id ASC',
      [id],
    );
    return { ...res.rows[0], items: itemsRes.rows };
  }
}

import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { MonthlyStatement, StatementVerification, Statement, Invoice, InvoiceItem } from '../model/invoices.model';

@Injectable()
export class InvoicesRepository {
  async findAll(): Promise<MonthlyStatement[]> {
    const res = await pool.query<MonthlyStatement>(
      `SELECT ms.*, c.name AS company_name
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
        ORDER BY ms.year DESC, ms.month DESC, ms.id DESC`
    );
    return res.rows;
  }

  async findByCompanyId(companyId: number): Promise<MonthlyStatement[]> {
    const res = await pool.query<MonthlyStatement>(
      `SELECT ms.*, c.name AS company_name
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
        WHERE ms.company_id = $1
        ORDER BY ms.year DESC, ms.month DESC, ms.id DESC`,
      [companyId],
    );
    return res.rows;
  }

  async findStatementDetails(id: number): Promise<any | null> {
    const stmtRes = await pool.query(
      `SELECT ms.*, c.name AS company_name, c.email AS company_email, c.phone AS company_phone
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
        WHERE ms.id = $1`,
      [id],
    );
    if (!stmtRes.rows[0]) return null;

    const verifications = await this.findVerifications(id);

    const tripsRes = await pool.query(
      `SELECT st.trip_amount AS statement_trip_amount,
              t.id, t.trip_number, t.status, t.trip_amount, t.expenses, t.start_time, t.end_time,
              o.order_number, o.pickup_location, o.drop_location, o.vehicle_type
         FROM statement_trips st
         JOIN trips t ON st.trip_id = t.id
         LEFT JOIN orders o ON t.order_id = o.id
        WHERE st.statement_id = $1
        ORDER BY t.id ASC`,
      [id],
    );

    return {
      ...stmtRes.rows[0],
      verifications,
      trips: tripsRes.rows,
    };
  }

  async consolidateStatement(companyId: number, month: number, year: number): Promise<MonthlyStatement> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tripsRes = await client.query(
        `SELECT t.id, t.trip_number, t.trip_amount, t.expenses, t.end_time, t.created_at,
                o.order_number, o.pickup_location, o.drop_location
           FROM trips t
           JOIN orders o ON t.order_id = o.id
          WHERE o.company_id = $1
            AND t.status = 'completed'
            AND EXTRACT(MONTH FROM COALESCE(t.end_time, t.created_at)) = $2
            AND EXTRACT(YEAR FROM COALESCE(t.end_time, t.created_at)) = $3
          ORDER BY t.id ASC`,
        [companyId, month, year],
      );

      const trips = tripsRes.rows;
      const totalTrips = trips.length;
      const totalAmount = trips.reduce((sum, trip) => sum + Number(trip.trip_amount || 0), 0);
      const totalExpenses = trips.reduce((sum, trip) => {
        const expenses = Array.isArray(trip.expenses) ? trip.expenses : [];
        return sum + expenses.reduce((sub: number, e: any) => sub + Number(e.amount || 0), 0);
      }, 0);
      const netAmount = Math.round((totalAmount + totalExpenses) * 100) / 100;

      // Check existing statement
      const existingRes = await client.query<MonthlyStatement>(
        'SELECT * FROM monthly_statements WHERE company_id = $1 AND month = $2 AND year = $3',
        [companyId, month, year],
      );

      let statement: MonthlyStatement;
      if (existingRes.rows.length > 0) {
        const updateRes = await client.query<MonthlyStatement>(
          `UPDATE monthly_statements
              SET total_trips = $1, total_amount = $2, total_expenses = $3, net_amount = $4, updated_at = NOW()
            WHERE id = $5
            RETURNING *`,
          [totalTrips, totalAmount, totalExpenses, netAmount, existingRes.rows[0].id],
        );
        statement = updateRes.rows[0];
      } else {
        const insertRes = await client.query<MonthlyStatement>(
          `INSERT INTO monthly_statements (company_id, month, year, total_trips, total_amount, total_expenses, net_amount, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
           RETURNING *`,
          [companyId, month, year, totalTrips, totalAmount, totalExpenses, netAmount],
        );
        statement = insertRes.rows[0];
      }

      // Refresh statement_trips links
      await client.query('DELETE FROM statement_trips WHERE statement_id = $1', [statement.id]);
      for (const trip of trips) {
        await client.query(
          'INSERT INTO statement_trips (statement_id, trip_id, trip_amount) VALUES ($1, $2, $3)',
          [statement.id, trip.id, Number(trip.trip_amount || 0)],
        );
      }

      await client.query('COMMIT');
      return statement;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async findById(id: number): Promise<MonthlyStatement | null> {
    const res = await pool.query<MonthlyStatement>(
      `SELECT ms.*, c.name AS company_name
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
        WHERE ms.id = $1`,
      [id],
    );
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

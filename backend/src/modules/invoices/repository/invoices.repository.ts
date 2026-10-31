import { Injectable, BadRequestException } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { MonthlyStatement, StatementVerification, Statement, Invoice, InvoiceItem } from '../model/invoices.model';
import { generateReferenceCode } from '../../../shared/utils/reference-code.util';

@Injectable()
export class InvoicesRepository {
  async findAll(): Promise<MonthlyStatement[]> {
    const res = await pool.query<MonthlyStatement>(
      `SELECT ms.*, c.name AS company_name, c.email AS company_email, c.contact_name AS company_contact_name,
              u.name AS creator_name, u.email AS creator_email,
              (SELECT COUNT(*) FROM statement_verifications sv WHERE sv.statement_id = ms.id) AS verification_count
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
         LEFT JOIN users u ON ms.created_by = u.id
        ORDER BY ms.year DESC, ms.month DESC, ms.id DESC`
    );
    return res.rows;
  }

  async findByCompanyId(companyId: number, onlyPublished = false): Promise<MonthlyStatement[]> {
    let query = `
      SELECT ms.*, c.name AS company_name, c.email AS company_email, c.contact_name AS company_contact_name,
             u.name AS creator_name, u.email AS creator_email,
             (SELECT COUNT(*) FROM statement_verifications sv WHERE sv.statement_id = ms.id) AS verification_count
        FROM monthly_statements ms
        JOIN companies c ON ms.company_id = c.id
        LEFT JOIN users u ON ms.created_by = u.id
       WHERE ms.company_id = $1
    `;
    if (onlyPublished) {
      query += ` AND ms.status IN ('published', 'sent')`;
    }
    query += ` ORDER BY ms.year DESC, ms.month DESC, ms.id DESC`;
    const res = await pool.query<MonthlyStatement>(query, [companyId]);
    return res.rows;
  }

  async findByCompanyAndPeriod(companyId: number, month: number, year: number): Promise<MonthlyStatement | null> {
    const res = await pool.query<MonthlyStatement>(
      `SELECT ms.*, c.name AS company_name, c.email AS company_email, c.contact_name AS company_contact_name,
              u.name AS creator_name, u.email AS creator_email,
              (SELECT COUNT(*) FROM statement_verifications sv WHERE sv.statement_id = ms.id) AS verification_count
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
         LEFT JOIN users u ON ms.created_by = u.id
        WHERE ms.company_id = $1 AND ms.month = $2 AND ms.year = $3`,
      [companyId, month, year],
    );
    return res.rows[0] || null;
  }

  async findStatementDetails(id: number | string): Promise<any | null> {
    const isNum = typeof id === 'number' || (!isNaN(Number(id)) && /^\d+$/.test(String(id)));
    const stmtRes = await pool.query(
      `SELECT ms.*, c.name AS company_name, c.email AS company_email, c.contact_name AS company_contact_name, c.phone AS company_phone, c.address AS company_address,
              c.driver_share_percent AS company_driver_share_percent,
              COALESCE(c.platform_share_percent, c.company_share_percent, 70.00) AS company_platform_share_percent,
              u.name AS creator_name, u.email AS creator_email
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
         LEFT JOIN users u ON ms.created_by = u.id
        WHERE ${isNum ? 'ms.id = $1' : 'ms.statement_number = $1'}`,
      [id],
    );
    if (!stmtRes.rows[0]) return null;

    const actualId = stmtRes.rows[0].id;
    const verifications = await this.findVerifications(actualId);

    const tripsRes = await pool.query(
      `SELECT st.trip_amount AS statement_trip_amount,
              st.applied_rate,
              st.driver_share_amount AS st_driver_share_amount,
              st.platform_share_amount AS st_platform_share_amount,
              t.id, t.trip_number, t.status, t.trip_amount, t.start_time, t.end_time, t.created_at,
              t.driver_share_percent, t.company_share_percent, t.platform_share_percent,
              t.driver_share_amount, t.company_share_amount, t.platform_share_amount,
              t.driver_id,
              u_driver.name AS driver_name,
              o.order_number, o.pickup_location, o.drop_location, o.vehicle_type
         FROM statement_trips st
         JOIN trips t ON st.trip_id = t.id
         LEFT JOIN orders o ON t.order_id = o.id
         LEFT JOIN drivers d ON t.driver_id = d.id
         LEFT JOIN users u_driver ON d.user_id = u_driver.id
        WHERE st.statement_id = $1
        ORDER BY t.id ASC`,
      [actualId],
    );

    const rawStmt = stmtRes.rows[0];
    const tripIds = tripsRes.rows.map((trip: any) => trip.id).filter(Boolean);
    const expensesByTripId: Record<string, any[]> = {};
    if (tripIds.length > 0) {
      try {
        const expRes = await pool.query(
          `SELECT id, trip_id, expense_type, amount, description, receipt_url, created_at
             FROM trip_expenses
            WHERE trip_id = ANY($1::bigint[])
            ORDER BY id ASC`,
          [tripIds],
        );
        for (const exp of expRes.rows) {
          const tid = String(exp.trip_id);
          if (!expensesByTripId[tid]) expensesByTripId[tid] = [];
          expensesByTripId[tid].push({
            id: exp.id,
            type: exp.expense_type,
            amount: Number(exp.amount),
            description: exp.description,
            receipt_url: exp.receipt_url,
          });
        }
      } catch (_err) {
        // Fallback gracefully if trip_expenses is inaccessible
      }
    }

    const trips = tripsRes.rows.map((trip: any) => {
      const tripAmount = Number(trip.statement_trip_amount || trip.trip_amount || 0);
      const appliedRate = trip.applied_rate !== null && trip.applied_rate !== undefined
        ? Number(trip.applied_rate)
        : Number(trip.driver_share_percent || rawStmt.company_driver_share_percent || 30.00);
      const platformPercent = Number(trip.platform_share_percent || trip.company_share_percent || rawStmt.company_platform_share_percent || (100 - appliedRate));
      const driverAmount = trip.st_driver_share_amount !== null && trip.st_driver_share_amount !== undefined
        ? Number(trip.st_driver_share_amount)
        : (trip.driver_share_amount !== null && trip.driver_share_amount !== undefined
            ? Number(trip.driver_share_amount)
            : Math.round(tripAmount * (appliedRate / 100) * 100) / 100);
      const platformAmount = trip.st_platform_share_amount !== null && trip.st_platform_share_amount !== undefined
        ? Number(trip.st_platform_share_amount)
        : (trip.platform_share_amount !== null && trip.platform_share_amount !== undefined
            ? Number(trip.platform_share_amount)
            : (trip.company_share_amount !== null && trip.company_share_amount !== undefined
                ? Number(trip.company_share_amount)
                : Math.round(tripAmount * (platformPercent / 100) * 100) / 100));

      const expenses = expensesByTripId[String(trip.id)] || (Array.isArray(trip.expenses) ? trip.expenses : []);

      return {
        ...trip,
        expenses,
        trip_amount: tripAmount,
        applied_rate: appliedRate,
        driver_share_percent: appliedRate,
        platform_share_percent: platformPercent,
        driver_share_amount: driverAmount,
        platform_share_amount: platformAmount,
      };
    });

    const totalDriverShare = rawStmt.total_driver_share !== null && rawStmt.total_driver_share !== undefined
      ? Number(rawStmt.total_driver_share)
      : Math.round(trips.reduce((sum: number, t: any) => sum + Number(t.driver_share_amount || 0), 0) * 100) / 100;
    const totalPlatformShare = rawStmt.total_platform_share !== null && rawStmt.total_platform_share !== undefined
      ? Number(rawStmt.total_platform_share)
      : Math.round(trips.reduce((sum: number, t: any) => sum + Number(t.platform_share_amount || 0), 0) * 100) / 100;

    let invoice: any = null;
    try {
      const invRes = await pool.query(
        `SELECT id, statement_id, invoice_number, issue_date, due_date, subtotal, tax_amount, discount, total_amount, payment_status, created_at
           FROM invoices
          WHERE statement_id = $1
          LIMIT 1`,
        [id],
      );
      if (invRes.rows[0]) {
        invoice = invRes.rows[0];
      }
    } catch {
      // Fallback gracefully if statement_id column is not yet queried
    }

    return {
      ...rawStmt,
      driver_share_percent: rawStmt.company_driver_share_percent || 30.00,
      platform_share_percent: rawStmt.company_platform_share_percent || 70.00,
      total_driver_share: totalDriverShare,
      total_platform_share: totalPlatformShare,
      creator: rawStmt.created_by
        ? {
            id: Number(rawStmt.created_by),
            name: rawStmt.creator_name || `Admin #${rawStmt.created_by}`,
            email: rawStmt.creator_email || 'admin@hired.com',
          }
        : null,
      verifications,
      trips,
      invoice,
    };
  }

  async getStatementExpensesCount(statementId: number): Promise<number> {
    try {
      const res = await pool.query(
        `SELECT COUNT(*)::int AS count
           FROM trip_expenses te
           JOIN statement_trips st ON te.trip_id = st.trip_id
          WHERE st.statement_id = $1`,
        [statementId],
      );
      return Number(res.rows[0]?.count || 0);
    } catch {
      return 0;
    }
  }

  async consolidateStatement(companyId: number, month: number, year: number, createdBy?: number): Promise<MonthlyStatement> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tripsRes = await client.query(
        `SELECT t.id, t.trip_number, t.trip_amount, t.end_time, t.created_at,
                t.driver_share_percent, t.platform_share_percent, t.company_share_percent,
                t.driver_share_amount, t.platform_share_amount, t.company_share_amount,
                COALESCE((SELECT SUM(amount) FROM trip_expenses te WHERE te.trip_id = t.id), 0) AS expenses_amount,
                o.order_number, o.pickup_location, o.drop_location
           FROM trips t
           JOIN orders o ON t.order_id = o.id
          WHERE o.company_id = $1
            AND t.status IN ('closed', 'completed')
            AND EXTRACT(MONTH FROM COALESCE(t.end_time, t.created_at)) = $2
            AND EXTRACT(YEAR FROM COALESCE(t.end_time, t.created_at)) = $3
          ORDER BY t.id ASC`,
        [companyId, month, year],
      );

      const trips = tripsRes.rows.map((trip: any) => {
        const tripAmount = Number(trip.trip_amount || 0);
        const appliedRate = trip.driver_share_percent != null
          ? Number(trip.driver_share_percent)
          : 30.00;
        const driverShareAmount = trip.driver_share_amount != null
          ? Number(trip.driver_share_amount)
          : Math.round((tripAmount * (appliedRate / 100)) * 100) / 100;
        const platformShareAmount = trip.platform_share_amount != null
          ? Number(trip.platform_share_amount)
          : (trip.company_share_amount != null
              ? Number(trip.company_share_amount)
              : Math.round((tripAmount - driverShareAmount) * 100) / 100);

        return {
          ...trip,
          trip_amount: tripAmount,
          applied_rate: appliedRate,
          driver_share_amount: driverShareAmount,
          platform_share_amount: platformShareAmount,
        };
      });

      const totalTrips = trips.length;
      const totalAmount = Math.round(trips.reduce((sum, trip) => sum + Number(trip.trip_amount || 0), 0) * 100) / 100;
      const totalExpenses = Math.round(trips.reduce((sum, trip) => {
        if (trip.expenses_amount !== undefined && trip.expenses_amount !== null) {
          return sum + Number(trip.expenses_amount || 0);
        }
        const expenses = Array.isArray(trip.expenses) ? trip.expenses : [];
        return sum + expenses.reduce((sub: number, e: any) => sub + Number(e.amount || 0), 0);
      }, 0) * 100) / 100;
      const netAmount = Math.round((totalAmount + totalExpenses) * 100) / 100;

      const totalDriverShare = Math.round(trips.reduce((sum, trip) => sum + Number(trip.driver_share_amount || 0), 0) * 100) / 100;
      const totalPlatformShare = Math.round(trips.reduce((sum, trip) => sum + Number(trip.platform_share_amount || 0), 0) * 100) / 100;

      // Check existing statement
      const existingRes = await client.query<MonthlyStatement>(
        'SELECT * FROM monthly_statements WHERE company_id = $1 AND month = $2 AND year = $3',
        [companyId, month, year],
      );

      let statement: MonthlyStatement;
      if (existingRes.rows.length > 0) {
        const existingStmt = existingRes.rows[0];
        const lockedStatuses = ['pending_second_verification', 'verified', 'published', 'sent'];
        if (lockedStatuses.includes(existingStmt.status)) {
          throw new BadRequestException('Statement has already been verified or published and cannot be re-generated.');
        }
        const updateRes = await client.query<MonthlyStatement>(
          `UPDATE monthly_statements
              SET total_trips = $1, total_amount = $2, total_expenses = $3, net_amount = $4,
                  total_driver_share = $5, total_platform_share = $6,
                  status = 'draft',
                  created_by = COALESCE(created_by, $7), updated_at = NOW()
            WHERE id = $8
            RETURNING *`,
          [totalTrips, totalAmount, totalExpenses, netAmount, totalDriverShare, totalPlatformShare, createdBy || 1, existingRes.rows[0].id],
        );
        statement = updateRes.rows[0];

        // Reset verifications so approval cycle starts fresh upon re-generating
        await client.query('DELETE FROM statement_verifications WHERE statement_id = $1', [statement.id]);
      } else {
        const statementNumber = `STM-${year}-${generateReferenceCode('', 6).replace(/^-/, '')}`;
        const insertRes = await client.query<MonthlyStatement>(
          `INSERT INTO monthly_statements (company_id, month, year, total_trips, total_amount, total_expenses, net_amount, total_driver_share, total_platform_share, status, created_by, statement_number)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'draft', $10, $11)
           RETURNING *`,
          [companyId, month, year, totalTrips, totalAmount, totalExpenses, netAmount, totalDriverShare, totalPlatformShare, createdBy || 1, statementNumber],
        );
        statement = insertRes.rows[0];
      }

      // Refresh statement_trips links
      await client.query('DELETE FROM statement_trips WHERE statement_id = $1', [statement.id]);
      for (const trip of trips) {
        await client.query(
          `INSERT INTO statement_trips (statement_id, trip_id, trip_amount, applied_rate, driver_share_amount, platform_share_amount)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            statement.id,
            trip.id,
            Number(trip.trip_amount || 0),
            Number(trip.applied_rate || 30.00),
            Number(trip.driver_share_amount || 0),
            Number(trip.platform_share_amount || 0),
          ],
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

  async findById(id: number | string): Promise<MonthlyStatement | null> {
    const isNum = typeof id === 'number' || (!isNaN(Number(id)) && /^\d+$/.test(String(id)));
    const res = await pool.query<MonthlyStatement>(
      `SELECT ms.*, c.name AS company_name, c.email AS company_email, c.contact_name AS company_contact_name,
              u.name AS creator_name, u.email AS creator_email
         FROM monthly_statements ms
         JOIN companies c ON ms.company_id = c.id
         LEFT JOIN users u ON ms.created_by = u.id
        WHERE ${isNum ? 'ms.id = $1' : 'ms.statement_number = $1'}`,
      [id],
    );
    return res.rows[0] || null;
  }

  async findVerifications(statementId: number): Promise<StatementVerification[]> {
    const res = await pool.query<StatementVerification>(
      `SELECT sv.*, u.name AS verifier_name, u.email AS verifier_email
         FROM statement_verifications sv
         LEFT JOIN users u ON sv.verified_by = u.id
        WHERE sv.statement_id = $1
        ORDER BY sv.id ASC`,
      [statementId],
    );
    return res.rows;
  }

  async createStatement(data: Partial<MonthlyStatement>): Promise<MonthlyStatement> {
    const statementNumber = data.statement_number || `STM-${data.year || new Date().getFullYear()}-${generateReferenceCode('', 6).replace(/^-/, '')}`;
    const query = `
      INSERT INTO monthly_statements (company_id, month, year, total_trips, total_amount, total_expenses, net_amount, total_driver_share, total_platform_share, status, created_by, statement_number)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'draft', $10, $11)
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
      data.total_driver_share || 0.00,
      data.total_platform_share || 0.00,
      data.created_by || 1,
      statementNumber,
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

  async publishStatement(id: number, publishedBy: number): Promise<MonthlyStatement | null> {
    try {
      const res = await pool.query<MonthlyStatement>(
        `UPDATE monthly_statements
            SET status = 'published',
                published_by = $1,
                published_at = NOW(),
                updated_at = NOW()
          WHERE id = $2
          RETURNING *`,
        [publishedBy, id],
      );
      if (res.rows[0]) return res.rows[0];
    } catch (_err) {
      // Fallback if published_by / published_at columns are not yet in table
      return this.updateStatementStatus(id, 'published');
    }
    return this.updateStatementStatus(id, 'published');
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
        INSERT INTO invoices (company_id, statement_id, invoice_number, customer_id, issue_date, due_date, subtotal, tax_amount, discount, total_amount, payment_status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `;
      const invRes = await client.query<Invoice>(invQuery, [
        data.company_id,
        data.statement_id || null,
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
      `SELECT i.*, 
              c.name AS company_name, c.email AS company_email, c.phone AS company_phone, c.address AS company_address,
              s.statement_number
         FROM invoices i
         LEFT JOIN companies c ON i.company_id = c.id
         LEFT JOIN monthly_statements s ON i.statement_id = s.id
        WHERE i.company_id = $1
        ORDER BY i.issue_date DESC, i.id DESC`,
      [companyId],
    );
    return res.rows;
  }

  async findInvoiceById(id: number | string): Promise<Invoice | null> {
    const isNum = typeof id === 'number' || (!isNaN(Number(id)) && /^\d+$/.test(String(id)));
    const query = isNum
      ? `SELECT i.*, 
                c.name AS company_name, c.email AS company_email, c.phone AS company_phone, c.address AS company_address,
                s.statement_number
           FROM invoices i
           LEFT JOIN companies c ON i.company_id = c.id
           LEFT JOIN monthly_statements s ON i.statement_id = s.id
          WHERE i.id = $1`
      : `SELECT i.*, 
                c.name AS company_name, c.email AS company_email, c.phone AS company_phone, c.address AS company_address,
                s.statement_number
           FROM invoices i
           LEFT JOIN companies c ON i.company_id = c.id
           LEFT JOIN monthly_statements s ON i.statement_id = s.id
          WHERE i.invoice_number = $1`;
    const res = await pool.query<Invoice>(query, [id]);
    if (!res.rows[0]) return null;

    const itemsRes = await pool.query<InvoiceItem>(
      'SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id ASC',
      [res.rows[0].id],
    );
    return { ...res.rows[0], items: itemsRes.rows };
  }

  async findInvoiceByStatementId(statementId: number): Promise<Invoice | null> {
    const res = await pool.query<Invoice>(
      `SELECT i.*, 
              c.name AS company_name, c.email AS company_email, c.phone AS company_phone, c.address AS company_address,
              s.statement_number
         FROM invoices i
         LEFT JOIN companies c ON i.company_id = c.id
         LEFT JOIN monthly_statements s ON i.statement_id = s.id
        WHERE i.statement_id = $1
        LIMIT 1`,
      [statementId],
    );
    if (!res.rows[0]) return null;

    const itemsRes = await pool.query<InvoiceItem>(
      'SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id ASC',
      [res.rows[0].id],
    );
    return { ...res.rows[0], items: itemsRes.rows };
  }


  async recordPaymentSubmission(
    invoiceId: number,
    paymentData: {
      payment_reference: string;
      payment_method: string;
      bank_name: string;
      payment_date: string;
      paid_amount?: number;
      payment_receipt_url?: string | null;
      payment_receipt_name?: string | null;
      payment_receipt_path?: string | null;
      payment_notes?: string | null;
    },
  ): Promise<Invoice | null> {
    const query = `
      UPDATE invoices
         SET payment_status = 'in_progress',
             payment_reference = $1,
             payment_method = $2,
             bank_name = $3,
             payment_date = $4,
             paid_amount = COALESCE($5, total_amount),
             payment_receipt_url = COALESCE($6, payment_receipt_url),
             payment_receipt_name = COALESCE($7, payment_receipt_name),
             payment_receipt_path = COALESCE($8, payment_receipt_path),
             payment_notes = $9,
             payment_submitted_at = CURRENT_TIMESTAMP,
             payment_verified_by = NULL,
             payment_verified_at = NULL,
             updated_at = CURRENT_TIMESTAMP
       WHERE id = $10
       RETURNING *
    `;
    const res = await pool.query<Invoice>(query, [
      paymentData.payment_reference,
      paymentData.payment_method,
      paymentData.bank_name,
      paymentData.payment_date,
      paymentData.paid_amount ?? null,
      paymentData.payment_receipt_url ?? null,
      paymentData.payment_receipt_name ?? null,
      paymentData.payment_receipt_path ?? null,
      paymentData.payment_notes ?? null,
      invoiceId,
    ]);

    if (!res.rows[0]) return null;

    const itemsRes = await pool.query<InvoiceItem>(
      'SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id ASC',
      [res.rows[0].id],
    );
    return { ...res.rows[0], items: itemsRes.rows };
  }

async findAllInvoices(filters?: { status?: string; search?: string }): Promise<Invoice[]> {
    let query = `
      SELECT i.*, 
             c.name AS company_name, c.email AS company_email, c.phone AS company_phone, c.address AS company_address,
             s.month AS statement_month, s.year AS statement_year, s.total_trips AS statement_total_trips, s.statement_number,
             u.name AS verified_by_name
        FROM invoices i
        LEFT JOIN companies c ON i.company_id = c.id
        LEFT JOIN monthly_statements s ON i.statement_id = s.id
        LEFT JOIN users u ON i.payment_verified_by = u.id
       WHERE 1=1
    `;
    const params: any[] = [];

    if (filters?.status && filters.status !== 'all') {
      if (filters.status === 'in_progress' || filters.status === 'payment_submitted') {
        params.push('in_progress', 'payment_submitted');
        const p2 = params.length;
        const p1 = p2 - 1;
        query += ' AND i.payment_status IN ($' + p1 + ', $' + p2 + ')';
      } else {
        params.push(filters.status);
        query += ' AND i.payment_status = $' + params.length;
      }
    }

    if (filters?.search && filters.search.trim()) {
      const term = '%' + filters.search.trim().toLowerCase() + '%';
      params.push(term);
      const pIdx = params.length;
      query += ' AND (LOWER(i.invoice_number) LIKE $' + pIdx + ' OR LOWER(COALESCE(c.name, \'\')) LIKE $' + pIdx + ' OR LOWER(COALESCE(i.payment_reference, \'\')) LIKE $' + pIdx + ')';
    }

    query += ` ORDER BY i.id DESC`;

    const res = await pool.query<Invoice>(query, params);
    if (res.rows.length === 0) return [];

    const invoiceIds = res.rows.map((r) => r.id);
    const itemsRes = await pool.query<InvoiceItem>(
      'SELECT * FROM invoice_items WHERE invoice_id = ANY($1::int[]) ORDER BY id ASC',
      [invoiceIds],
    );

    const itemsByInvoiceId = new Map<number, InvoiceItem[]>();
    for (const item of itemsRes.rows) {
      const existing = itemsByInvoiceId.get(item.invoice_id) || [];
      existing.push(item);
      itemsByInvoiceId.set(item.invoice_id, existing);
    }

    return res.rows.map((row) => ({
      ...row,
      items: itemsByInvoiceId.get(row.id) || [],
      statement: row.statement_id
        ? {
            id: Number(row.statement_id),
            month: (row as any).statement_month,
            year: (row as any).statement_year,
            total_trips: (row as any).statement_total_trips,
          }
        : undefined,
    }));
  }

  async verifyInvoicePayment(
    invoiceId: number,
    adminId: number,
    action: 'approve' | 'reject',
    notes?: string,
  ): Promise<Invoice | null> {
    let query: string;
    let params: any[];

    if (action === 'approve') {
      query = `
        UPDATE invoices
           SET payment_status = 'paid',
               payment_verified_by = $1,
               payment_verified_at = CURRENT_TIMESTAMP,
               payment_notes = COALESCE($2, payment_notes),
               paid_amount = COALESCE(paid_amount, total_amount),
               updated_at = CURRENT_TIMESTAMP
         WHERE id = $3
         RETURNING *
      `;
      params = [adminId, notes || null, invoiceId];
    } else {
      query = `
        UPDATE invoices
           SET payment_status = 'pending',
               payment_verified_by = $1,
               payment_verified_at = CURRENT_TIMESTAMP,
               payment_notes = $2,
               updated_at = CURRENT_TIMESTAMP
         WHERE id = $3
         RETURNING *
      `;
      params = [adminId, notes || null, invoiceId];
    }

    const res = await pool.query<Invoice>(query, params);
    if (!res.rows[0]) return null;
    return this.findInvoiceById(invoiceId);
  }

  async getSystemSetting(key: string): Promise<string | null> {
    try {
      const res = await pool.query<{ value: string }>(
        'SELECT value FROM system_settings WHERE key = $1 LIMIT 1',
        [key],
      );
      return res.rows[0]?.value || null;
    } catch {
      return null;
    }
  }
}

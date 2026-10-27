import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import {
  SystemMetrics,
  BillingIssueItem,
  DriverDelayItem,
  CompanyPerformanceItem,
  DriverPayoutItem,
  TripReportItem,
  OrderReportItem,
  DriverWorkItem,
} from '../model/reports.model';
import {
  BillingIssuesFilterDto,
  DriverDelaysFilterDto,
  CompanyPerformanceFilterDto,
  DriverPayoutsFilterDto,
  TripsReportFilterDto,
  OrdersReportFilterDto,
  DriverWorkFilterDto,
} from '../validation/reports.dto';

@Injectable()
export class ReportsRepository {
  async getMetrics(): Promise<SystemMetrics> {
    const ordersRes = await pool.query('SELECT COUNT(*) FROM orders');
    const tripsRes = await pool.query('SELECT COUNT(*) FROM trips');
    const driversRes = await pool.query("SELECT COUNT(*) FROM drivers WHERE status = 'active'");
    const companiesRes = await pool.query("SELECT COUNT(*) FROM companies WHERE status = 'active'");
    const payrollRes = await pool.query(
      'SELECT COALESCE(SUM(trip_amount), 0) as total_revenue, COALESCE(SUM(driver_amount), 0) as total_payouts FROM payroll_records',
    );
    const activeTripsRes = await pool.query("SELECT COUNT(*) FROM trips WHERE status = 'ongoing'");
    const pendingOrdersRes = await pool.query("SELECT COUNT(*) FROM orders WHERE status = 'received'");
    const availableDriversRes = await pool.query(
      "SELECT COUNT(*) FROM drivers d WHERE d.status = 'active' AND d.id NOT IN (SELECT driver_id FROM trips WHERE status = 'ongoing' AND driver_id IS NOT NULL)",
    );
    const openStatementsRes = await pool.query(
      "SELECT COALESCE(SUM(net_amount), 0) as open_statements_amount FROM monthly_statements WHERE status IN ('draft', 'pending_verification', 'pending', 'verified')",
    );

    return {
      totalOrders: parseInt(ordersRes.rows[0].count, 10),
      totalTrips: parseInt(tripsRes.rows[0].count, 10),
      activeDrivers: parseInt(driversRes.rows[0].count, 10),
      activeCompanies: parseInt(companiesRes.rows[0].count, 10),
      totalRevenue: parseFloat(payrollRes.rows[0].total_revenue),
      totalDriverPayouts: parseFloat(payrollRes.rows[0].total_payouts),
      activeTripsCount: parseInt(activeTripsRes.rows[0].count, 10),
      pendingOrdersCount: parseInt(pendingOrdersRes.rows[0].count, 10),
      availableDriversCount: parseInt(availableDriversRes.rows[0].count, 10),
      openStatementsAmount: parseFloat(openStatementsRes.rows[0].open_statements_amount),
    };
  }

  /**
   * 1. Billing Issues Report: Discrepancies between trip and invoice/statement data
   */
  async getBillingIssues(filters: BillingIssuesFilterDto = {}): Promise<BillingIssueItem[]> {
    const conditions: string[] = [
      `(
        (t.status = 'cancelled' AND st.id IS NOT NULL)
        OR (st.id IS NULL AND t.status IN ('closed', 'completed'))
        OR (st.trip_amount IS NOT NULL AND t.trip_amount != st.trip_amount)
        OR (inv.id IS NOT NULL AND inv.payment_verified_at IS NOT NULL AND inv.payment_status != 'paid' AND inv.payment_notes IS NOT NULL)
        OR (inv.id IS NOT NULL AND inv.payment_status != 'paid' AND (inv.due_date < CURRENT_DATE OR inv.payment_status = 'overdue'))
        OR (inv.payment_status IN ('overdue', 'unpaid') AND t.status IN ('closed', 'completed'))
        OR (o.estimated_amount IS NOT NULL AND ABS(t.trip_amount - o.estimated_amount) > 100)
      )`,
    ];
    const params: any[] = [];

    if (filters.companyId) {
      params.push(filters.companyId);
      conditions.push(`(o.company_id = $${params.length} OR c.id = $${params.length})`);
    }

    if (filters.status) {
      params.push(filters.status.toLowerCase());
      conditions.push(
        `(
          LOWER(t.status) = $${params.length}
          OR LOWER(COALESCE(inv.payment_status, '')) = $${params.length}
          OR LOWER(COALESCE(ms.status, '')) = $${params.length}
          OR (
            $${params.length} = 'declined'
            AND inv.payment_verified_at IS NOT NULL
            AND inv.payment_status != 'paid'
            AND inv.payment_notes IS NOT NULL
          )
          OR (
            $${params.length} = 'overdue'
            AND inv.due_date < CURRENT_DATE
            AND inv.payment_status != 'paid'
          )
        )`,
      );
    }

    if (filters.startDate) {
      params.push(filters.startDate);
      conditions.push(`t.created_at >= $${params.length}::timestamp`);
    }

    if (filters.endDate) {
      const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate.trim());
      params.push(filters.endDate);
      conditions.push(
        isDateOnly
          ? `t.created_at <= ($${params.length}::date + INTERVAL '1 day')`
          : `t.created_at <= $${params.length}::timestamp`,
      );
    }

    const query = `
      SELECT 
        t.id AS trip_id,
        COALESCE(t.trip_number, CONCAT('TRP-', t.id)) AS trip_number,
        COALESCE(c.name, t.company_name, 'Unknown Company') AS company_name,
        COALESCE(o.company_id, (t.company_snapshot->>'company_id')::bigint, 0) AS company_id,
        COALESCE(t.trip_amount, 0)::numeric AS trip_amount,
        COALESCE(st.trip_amount, 0)::numeric AS billed_amount,
        CASE
          WHEN st.id IS NULL THEN COALESCE(t.trip_amount, 0)::numeric
          WHEN st.trip_amount IS NOT NULL AND t.trip_amount != st.trip_amount THEN ROUND(ABS(t.trip_amount - st.trip_amount)::numeric, 2)
          WHEN inv.payment_status != 'paid' THEN COALESCE(t.trip_amount, 0)::numeric
          ELSE ROUND(ABS(COALESCE(t.trip_amount, 0) - COALESCE(st.trip_amount, 0))::numeric, 2)
        END AS discrepancy_amount,
        CASE
          WHEN t.status = 'cancelled' AND st.id IS NOT NULL THEN 'Cancelled trip billed on statement'
          WHEN st.id IS NULL AND t.status IN ('closed', 'completed') THEN 'Unbilled closed trip (missing statement)'
          WHEN st.trip_amount IS NOT NULL AND t.trip_amount != st.trip_amount THEN 'Trip fare mismatch with statement'
          WHEN inv.payment_verified_at IS NOT NULL AND inv.payment_status != 'paid' AND inv.payment_notes IS NOT NULL THEN 'Invoice payment proof declined'
          WHEN inv.id IS NOT NULL AND inv.payment_status != 'paid' AND (inv.due_date < CURRENT_DATE OR inv.payment_status = 'overdue') THEN 'Invoice overdue (past due date)'
          WHEN inv.payment_status IN ('overdue', 'unpaid') THEN 'Invoice overdue'
          WHEN o.estimated_amount IS NOT NULL AND ABS(t.trip_amount - o.estimated_amount) > 100 THEN 'Significant variance from order estimate'
          ELSE 'Rate or invoice discrepancy'
        END AS discrepancy_reason,
        CASE
          WHEN inv.payment_verified_at IS NOT NULL AND inv.payment_status != 'paid' AND inv.payment_notes IS NOT NULL THEN 'declined'
          WHEN inv.id IS NOT NULL AND inv.payment_status != 'paid' AND (inv.due_date < CURRENT_DATE OR inv.payment_status = 'overdue') THEN 'overdue'
          ELSE COALESCE(inv.payment_status, ms.status, t.status)
        END AS status,
        inv.invoice_number,
        t.created_at
      FROM trips t
      JOIN orders o ON t.order_id = o.id
      LEFT JOIN companies c ON o.company_id = c.id
      LEFT JOIN statement_trips st ON t.id = st.trip_id
      LEFT JOIN monthly_statements ms ON st.statement_id = ms.id
      LEFT JOIN invoices inv ON ms.id = inv.statement_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY t.created_at DESC
    `;

    const res = await pool.query(query, params);
    const invoiceMap = new Map<string, BillingIssueItem>();
    const consolidatedList: BillingIssueItem[] = [];

    for (const row of res.rows) {
      const tripId = Number(row.trip_id);
      const tripNum = row.trip_number || `TRP-${tripId}`;
      const tripAmt = Number(row.trip_amount || 0);
      const billedAmt = Number(row.billed_amount || 0);
      const discAmt = Number(row.discrepancy_amount || 0);
      const invoiceNum = row.invoice_number ? String(row.invoice_number).trim() : null;

      if (invoiceNum) {
        if (!invoiceMap.has(invoiceNum)) {
          const item: BillingIssueItem = {
            trip_id: tripId,
            trip_number: tripNum,
            trip_count: 1,
            trip_numbers: [tripNum],
            company_name: row.company_name,
            company_id: Number(row.company_id),
            trip_amount: tripAmt,
            billed_amount: billedAmt,
            discrepancy_amount: discAmt,
            discrepancy_reason: row.discrepancy_reason,
            status: row.status,
            invoice_number: invoiceNum,
            created_at: row.created_at ? new Date(row.created_at).toISOString() : undefined,
          };
          invoiceMap.set(invoiceNum, item);
          consolidatedList.push(item);
        } else {
          const existing = invoiceMap.get(invoiceNum)!;
          existing.trip_count = (existing.trip_count || 1) + 1;
          if (existing.trip_numbers && !existing.trip_numbers.includes(tripNum)) {
            existing.trip_numbers.push(tripNum);
          }
          existing.trip_number = `${existing.trip_count} Trips (${existing.trip_numbers?.join(', ')})`;
          existing.trip_amount = Math.round((existing.trip_amount + tripAmt) * 100) / 100;
          existing.billed_amount = Math.round((existing.billed_amount + billedAmt) * 100) / 100;
          existing.discrepancy_amount = Math.round((existing.discrepancy_amount + discAmt) * 100) / 100;
        }
      } else {
        consolidatedList.push({
          trip_id: tripId,
          trip_number: tripNum,
          trip_count: 1,
          trip_numbers: [tripNum],
          company_name: row.company_name,
          company_id: Number(row.company_id),
          trip_amount: tripAmt,
          billed_amount: billedAmt,
          discrepancy_amount: discAmt,
          discrepancy_reason: row.discrepancy_reason,
          status: row.status,
          invoice_number: null,
          created_at: row.created_at ? new Date(row.created_at).toISOString() : undefined,
        });
      }
    }

    return consolidatedList;
  }

  /**
   * 2. Driver Delay Report: Drivers who delay trips most often
   */
  async getDriverDelays(filters: DriverDelaysFilterDto = {}): Promise<DriverDelayItem[]> {
    const tripConditions: string[] = [];
    const params: any[] = [];

    if (filters.driverId) {
      params.push(filters.driverId);
      tripConditions.push(`d.id = $${params.length}`);
    }

    if (filters.startDate) {
      params.push(filters.startDate);
      tripConditions.push(`t.created_at >= $${params.length}::timestamp`);
    }

    if (filters.endDate) {
      const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate.trim());
      params.push(filters.endDate);
      tripConditions.push(
        isDateOnly
          ? `t.created_at <= ($${params.length}::date + INTERVAL '1 day')`
          : `t.created_at <= $${params.length}::timestamp`,
      );
    }

    const whereClause = tripConditions.length > 0 ? `WHERE ${tripConditions.join(' AND ')}` : '';

    const query = `
      SELECT
        d.id AS driver_id,
        u.name AS driver_name,
        COALESCE(u.phone, '') AS driver_phone,
        COUNT(t.id)::int AS assigned_trips,
        COUNT(CASE 
          WHEN (t.end_time IS NOT NULL AND t.end_time > COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))
            OR (t.status = 'ongoing' AND NOW() > COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))
          THEN 1 
        END)::int AS delayed_trips,
        COALESCE(ROUND(AVG(CASE 
          WHEN (t.end_time IS NOT NULL AND t.end_time > COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))
            OR (t.status = 'ongoing' AND NOW() > COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))
          THEN GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(t.end_time, NOW()) - COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))) / 60)
        END)::numeric, 1), 0)::float AS avg_delay_minutes,
        CASE 
          WHEN COUNT(t.id) > 0 THEN 
            ROUND(((COUNT(t.id) - COUNT(CASE 
              WHEN (t.end_time IS NOT NULL AND t.end_time > COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))
                OR (t.status = 'ongoing' AND NOW() > COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))
              THEN 1 
            END))::numeric / COUNT(t.id)) * 100, 1)::float
          ELSE 100.0 
        END AS on_time_percentage
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      LEFT JOIN trips t ON t.driver_id = d.id
      LEFT JOIN orders o ON t.order_id = o.id
      ${whereClause}
      GROUP BY d.id, u.name, u.phone
      ORDER BY delayed_trips DESC, avg_delay_minutes DESC
    `;

    const res = await pool.query(query, params);
    return res.rows.map((row: any) => ({
      driver_id: Number(row.driver_id),
      driver_name: row.driver_name,
      driver_phone: row.driver_phone,
      assigned_trips: Number(row.assigned_trips || 0),
      delayed_trips: Number(row.delayed_trips || 0),
      avg_delay_minutes: Number(row.avg_delay_minutes || 0),
      on_time_percentage: Number(row.on_time_percentage || 0),
    }));
  }

  /**
   * 3. Company Volume & Success Rate Report: Orders per company and on-time delivery rate
   */
  async getCompanyPerformance(filters: CompanyPerformanceFilterDto = {}): Promise<CompanyPerformanceItem[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters.companyId) {
      params.push(filters.companyId);
      conditions.push(`c.id = $${params.length}`);
    }

    if (filters.startDate) {
      params.push(filters.startDate);
      conditions.push(`(o.created_at IS NULL OR o.created_at >= $${params.length}::timestamp)`);
    }

    if (filters.endDate) {
      const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate.trim());
      params.push(filters.endDate);
      conditions.push(
        isDateOnly
          ? `(o.created_at IS NULL OR o.created_at <= ($${params.length}::date + INTERVAL '1 day'))`
          : `(o.created_at IS NULL OR o.created_at <= $${params.length}::timestamp)`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT
        c.id AS company_id,
        c.name AS company_name,
        COUNT(DISTINCT o.id)::int AS total_orders,
        CASE
          WHEN COUNT(DISTINCT o.id) > 0 THEN
            ROUND((COUNT(DISTINCT CASE WHEN o.status IN ('accepted', 'ongoing', 'closed', 'completed') THEN o.id END)::numeric / COUNT(DISTINCT o.id)) * 100, 1)::float
          ELSE 0.0
        END AS accepted_percentage,
        COUNT(DISTINCT CASE WHEN t.status IN ('closed', 'completed') THEN t.id END)::int AS closed_trips,
        CASE
          WHEN COUNT(DISTINCT CASE WHEN t.status IN ('closed', 'completed') THEN t.id END) > 0 THEN
            ROUND((COUNT(DISTINCT CASE 
              WHEN t.status IN ('closed', 'completed') 
                AND (t.end_time IS NULL OR t.end_time <= COALESCE(t.eta, (COALESCE(t.start_time, t.created_at) + (COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) || ' minutes')::interval)))
              THEN t.id 
            END)::numeric / COUNT(DISTINCT CASE WHEN t.status IN ('closed', 'completed') THEN t.id END)) * 100, 1)::float
          ELSE 100.0
        END AS on_time_fulfillment_percentage,
        COALESCE(SUM(CASE WHEN t.status IN ('closed', 'completed') THEN t.trip_amount ELSE 0 END), 0)::float AS total_spend
      FROM companies c
      LEFT JOIN orders o ON o.company_id = c.id
      LEFT JOIN trips t ON t.order_id = o.id
      ${whereClause}
      GROUP BY c.id, c.name
      ORDER BY total_orders DESC, closed_trips DESC
    `;

    const res = await pool.query(query, params);
    return res.rows.map((row: any) => ({
      company_id: Number(row.company_id),
      company_name: row.company_name,
      total_orders: Number(row.total_orders || 0),
      accepted_percentage: Number(row.accepted_percentage || 0),
      closed_trips: Number(row.closed_trips || 0),
      on_time_fulfillment_percentage: Number(row.on_time_fulfillment_percentage || 0),
      total_spend: Number(row.total_spend || 0),
    }));
  }

  /**
   * 4. Driver Payout Report: Per-driver payouts, updating as trips close
   */
  async getDriverPayouts(filters: DriverPayoutsFilterDto = {}): Promise<DriverPayoutItem[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters.driverId) {
      params.push(filters.driverId);
      conditions.push(`d.id = $${params.length}`);
    }

    if (filters.startDate) {
      params.push(filters.startDate);
      conditions.push(`(t.created_at IS NULL OR t.created_at >= $${params.length}::timestamp)`);
    }

    if (filters.endDate) {
      const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate.trim());
      params.push(filters.endDate);
      conditions.push(
        isDateOnly
          ? `(t.created_at IS NULL OR t.created_at <= ($${params.length}::date + INTERVAL '1 day'))`
          : `(t.created_at IS NULL OR t.created_at <= $${params.length}::timestamp)`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT
        d.id AS driver_id,
        u.name AS driver_name,
        COALESCE(u.phone, '') AS driver_phone,
        COUNT(DISTINCT t.id)::int AS closed_trips,
        COALESCE(SUM(COALESCE(pr.driver_amount, t.driver_share_amount, ROUND(t.trip_amount * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2))), 0)::float AS total_earned,
        COALESCE(SUM(CASE 
          WHEN pr.payout_status = 'pending' OR pr.payment_status = 'pending' 
          THEN COALESCE(pr.driver_amount, t.driver_share_amount, ROUND(t.trip_amount * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2))
          ELSE 0 
        END), 0)::float AS pending_payouts,
        COALESCE(SUM(CASE 
          WHEN pr.payout_status = 'credited' OR pr.payment_status = 'paid' OR (pr.id IS NULL AND t.id IS NOT NULL)
          THEN COALESCE(pr.driver_amount, t.driver_share_amount, ROUND(t.trip_amount * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2))
          ELSE 0 
        END), 0)::float AS credited_payouts,
        COALESCE(w.balance, 0)::float AS wallet_balance
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      LEFT JOIN trips t ON t.driver_id = d.id AND t.status IN ('closed', 'completed')
      LEFT JOIN payroll_records pr ON pr.trip_id = t.id
      LEFT JOIN wallets w ON w.driver_id = d.id
      ${whereClause}
      GROUP BY d.id, u.name, u.phone, w.balance
      ORDER BY total_earned DESC, closed_trips DESC
    `;

    const res = await pool.query(query, params);
    return res.rows.map((row: any) => ({
      driver_id: Number(row.driver_id),
      driver_name: row.driver_name,
      driver_phone: row.driver_phone,
      closed_trips: Number(row.closed_trips || 0),
      total_earned: Number(row.total_earned || 0),
      pending_payouts: Number(row.pending_payouts || 0),
      credited_payouts: Number(row.credited_payouts || 0),
      wallet_balance: Number(row.wallet_balance || 0),
    }));
  }

  /**
   * 5. Trip Report: Filterable by Live / Daily / Monthly
   */
  async getTripReport(filters: TripsReportFilterDto = {}): Promise<TripReportItem[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    // Filter by operational window (live, daily, monthly)
    if (filters.filter === 'live') {
      conditions.push("t.status = 'ongoing'");
    } else if (filters.filter === 'daily') {
      conditions.push("t.created_at >= CURRENT_DATE AND t.created_at < CURRENT_DATE + INTERVAL '1 day'");
    } else if (filters.filter === 'monthly') {
      conditions.push("DATE_TRUNC('month', t.created_at) = DATE_TRUNC('month', CURRENT_DATE)");
    }

    if (filters.status) {
      params.push(filters.status.toLowerCase());
      conditions.push(`LOWER(t.status) = $${params.length}`);
    }

    if (filters.companyId) {
      params.push(filters.companyId);
      conditions.push(`o.company_id = $${params.length}`);
    }

    if (filters.driverId) {
      params.push(filters.driverId);
      conditions.push(`t.driver_id = $${params.length}`);
    }

    if (filters.startDate) {
      params.push(filters.startDate);
      conditions.push(`t.created_at >= $${params.length}::timestamp`);
    }

    if (filters.endDate) {
      const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate.trim());
      params.push(filters.endDate);
      conditions.push(
        isDateOnly
          ? `t.created_at <= ($${params.length}::date + INTERVAL '1 day')`
          : `t.created_at <= $${params.length}::timestamp`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT
        t.id AS trip_id,
        COALESCE(t.trip_number, CONCAT('TRP-', t.id)) AS trip_number,
        COALESCE(c.name, t.company_name, 'Unknown Company') AS company_name,
        COALESCE(u.name, t.driver_name, 'Unassigned') AS driver_name,
        CONCAT(o.pickup_location, ' → ', o.drop_location) AS route,
        o.pickup_location,
        o.drop_location,
        COALESCE(t.trip_amount, 0)::float AS trip_amount,
        t.status,
        t.start_time,
        t.end_time,
        t.created_at,
        COALESCE(
          ROUND(EXTRACT(EPOCH FROM (t.end_time - t.start_time)) / 60)::int,
          t.estimated_duration_minutes,
          o.estimated_duration_minutes
        ) AS duration_minutes,
        COALESCE(t.estimated_distance_km, o.estimated_distance_km, 0)::float AS distance_km
      FROM trips t
      JOIN orders o ON t.order_id = o.id
      LEFT JOIN companies c ON o.company_id = c.id
      LEFT JOIN drivers d ON t.driver_id = d.id
      LEFT JOIN users u ON d.user_id = u.id
      ${whereClause}
      ORDER BY t.created_at DESC
    `;

    const res = await pool.query(query, params);
    return res.rows.map((row: any) => ({
      trip_id: Number(row.trip_id),
      trip_number: row.trip_number,
      company_name: row.company_name,
      driver_name: row.driver_name,
      route: row.route,
      pickup_location: row.pickup_location,
      drop_location: row.drop_location,
      trip_amount: Number(row.trip_amount || 0),
      status: row.status,
      start_time: row.start_time ? new Date(row.start_time).toISOString() : null,
      end_time: row.end_time ? new Date(row.end_time).toISOString() : null,
      created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      duration_minutes: row.duration_minutes != null ? Number(row.duration_minutes) : null,
      distance_km: Number(row.distance_km || 0),
    }));
  }

  /**
   * 6. Order Report: Orders with status and outcome
   */
  async getOrderReport(filters: OrdersReportFilterDto = {}): Promise<OrderReportItem[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters.source) {
      params.push(filters.source.toLowerCase());
      conditions.push(`LOWER(o.source) = $${params.length}`);
    }

    if (filters.status) {
      params.push(filters.status.toLowerCase());
      conditions.push(`LOWER(o.status) = $${params.length}`);
    }

    if (filters.companyId) {
      params.push(filters.companyId);
      conditions.push(`o.company_id = $${params.length}`);
    }

    if (filters.startDate) {
      params.push(filters.startDate);
      conditions.push(`o.created_at >= $${params.length}::timestamp`);
    }

    if (filters.endDate) {
      const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate.trim());
      params.push(filters.endDate);
      conditions.push(
        isDateOnly
          ? `o.created_at <= ($${params.length}::date + INTERVAL '1 day')`
          : `o.created_at <= $${params.length}::timestamp`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT
        o.id AS order_id,
        COALESCE(o.order_number, CONCAT('ORD-', o.id)) AS order_number,
        COALESCE(c.name, 'Unknown Company') AS company_name,
        o.company_id,
        COALESCE(o.source, 'portal') AS source,
        o.pickup_location,
        o.drop_location,
        o.requested_date,
        o.requested_time,
        o.vehicle_type,
        o.passenger_count,
        COALESCE(o.estimated_amount, 0)::float AS estimated_amount,
        o.status,
        o.rejection_reason,
        t.trip_number,
        t.status AS trip_status,
        o.created_at
      FROM orders o
      LEFT JOIN companies c ON o.company_id = c.id
      LEFT JOIN trips t ON t.order_id = o.id
      ${whereClause}
      ORDER BY o.created_at DESC
    `;

    const res = await pool.query(query, params);
    return res.rows.map((row: any) => ({
      order_id: Number(row.order_id),
      order_number: row.order_number,
      company_name: row.company_name,
      company_id: Number(row.company_id),
      source: row.source,
      pickup_location: row.pickup_location,
      drop_location: row.drop_location,
      requested_date: row.requested_date ? String(row.requested_date).split('T')[0] : '',
      requested_time: String(row.requested_time || ''),
      vehicle_type: row.vehicle_type || 'standard',
      passenger_count: Number(row.passenger_count || 1),
      estimated_amount: Number(row.estimated_amount || 0),
      status: row.status,
      rejection_reason: row.rejection_reason || null,
      trip_number: row.trip_number || null,
      trip_status: row.trip_status || null,
      created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    }));
  }

  /**
   * 7. Driver (Staff) Work Report: Trips and activity per driver
   */
  async getDriverWork(filters: DriverWorkFilterDto = {}): Promise<DriverWorkItem[]> {
    const tripConditions: string[] = [];
    const params: any[] = [];

    if (filters.driverId) {
      params.push(filters.driverId);
      tripConditions.push(`d.id = $${params.length}`);
    }

    if (filters.startDate) {
      params.push(filters.startDate);
      tripConditions.push(`(t.created_at IS NULL OR t.created_at >= $${params.length}::timestamp)`);
    }

    if (filters.endDate) {
      const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate.trim());
      params.push(filters.endDate);
      tripConditions.push(
        isDateOnly
          ? `(t.created_at IS NULL OR t.created_at <= ($${params.length}::date + INTERVAL '1 day'))`
          : `(t.created_at IS NULL OR t.created_at <= $${params.length}::timestamp)`,
      );
    }

    const whereClause = tripConditions.length > 0 ? `WHERE ${tripConditions.join(' AND ')}` : '';

    const query = `
      SELECT
        d.id AS driver_id,
        u.name AS driver_name,
        COALESCE(u.phone, '') AS driver_phone,
        COUNT(CASE WHEN t.status IN ('closed', 'completed') THEN 1 END)::int AS trips_completed,
        COALESCE(SUM(CASE WHEN t.status IN ('closed', 'completed') THEN t.trip_amount ELSE 0 END), 0)::float AS total_fares,
        COALESCE(SUM(CASE WHEN t.status IN ('closed', 'completed') THEN COALESCE(t.estimated_distance_km, o.estimated_distance_km, 0) ELSE 0 END), 0)::float AS total_distance_km,
        COUNT(DISTINCT CASE WHEN t.status IN ('closed', 'completed', 'ongoing') THEN DATE(COALESCE(t.start_time, t.created_at)) END)::int AS active_days,
        COALESCE(ROUND(SUM(CASE 
          WHEN t.status IN ('closed', 'completed') AND t.start_time IS NOT NULL AND t.end_time IS NOT NULL 
          THEN EXTRACT(EPOCH FROM (t.end_time - t.start_time)) / 3600.0 
          WHEN t.status IN ('closed', 'completed') 
          THEN COALESCE(t.estimated_duration_minutes, o.estimated_duration_minutes, 60) / 60.0 
          ELSE 0 
        END)::numeric, 1), 0)::float AS total_hours_online,
        COALESCE(SUM(CASE 
          WHEN t.status IN ('closed', 'completed') 
          THEN COALESCE(t.driver_share_amount, ROUND(t.trip_amount * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2))
          ELSE 0 
        END), 0)::float AS total_driver_earnings
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      LEFT JOIN trips t ON t.driver_id = d.id
      LEFT JOIN orders o ON t.order_id = o.id
      ${whereClause}
      GROUP BY d.id, u.name, u.phone
      ORDER BY trips_completed DESC, total_fares DESC
    `;

    const res = await pool.query(query, params);
    return res.rows.map((row: any) => ({
      driver_id: Number(row.driver_id),
      driver_name: row.driver_name,
      driver_phone: row.driver_phone,
      trips_completed: Number(row.trips_completed || 0),
      total_fares: Number(row.total_fares || 0),
      total_distance_km: Number(row.total_distance_km || 0),
      active_days: Number(row.active_days || 0),
      total_hours_online: Number(row.total_hours_online || 0),
      total_driver_earnings: Number(row.total_driver_earnings || 0),
    }));
  }
}

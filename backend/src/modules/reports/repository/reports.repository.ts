import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { SystemMetrics } from '../model/reports.model';

@Injectable()
export class ReportsRepository {
  async getMetrics(): Promise<SystemMetrics> {
    const ordersRes = await pool.query("SELECT COUNT(*) FROM orders");
    const tripsRes = await pool.query("SELECT COUNT(*) FROM trips");
    const driversRes = await pool.query("SELECT COUNT(*) FROM drivers WHERE status = 'active'");
    const companiesRes = await pool.query("SELECT COUNT(*) FROM companies WHERE status = 'active'");
    const payrollRes = await pool.query("SELECT COALESCE(SUM(trip_amount), 0) as total_revenue, COALESCE(SUM(driver_amount), 0) as total_payouts FROM payroll_records");
    const activeTripsRes = await pool.query("SELECT COUNT(*) FROM trips WHERE status = 'ongoing'");
    const pendingOrdersRes = await pool.query("SELECT COUNT(*) FROM orders WHERE status = 'received'");
    const availableDriversRes = await pool.query(
      "SELECT COUNT(*) FROM drivers d WHERE d.status = 'active' AND d.id NOT IN (SELECT driver_id FROM trips WHERE status = 'ongoing' AND driver_id IS NOT NULL)"
    );
    const openStatementsRes = await pool.query(
      "SELECT COALESCE(SUM(net_amount), 0) as open_statements_amount FROM monthly_statements WHERE status IN ('draft', 'pending_verification', 'pending', 'verified')"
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
}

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

    return {
      totalOrders: parseInt(ordersRes.rows[0].count, 10),
      totalTrips: parseInt(tripsRes.rows[0].count, 10),
      activeDrivers: parseInt(driversRes.rows[0].count, 10),
      activeCompanies: parseInt(companiesRes.rows[0].count, 10),
      totalRevenue: parseFloat(payrollRes.rows[0].total_revenue),
      totalDriverPayouts: parseFloat(payrollRes.rows[0].total_payouts),
    };
  }
}

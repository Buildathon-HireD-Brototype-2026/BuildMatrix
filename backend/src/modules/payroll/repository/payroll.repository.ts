import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';
import { pool } from '../../../shared/database/pool';
import { PayrollRecord, Payroll } from '../model/payroll.model';

@Injectable()
export class PayrollRepository {
  async findAll(): Promise<PayrollRecord[]> {
    const res = await pool.query<PayrollRecord>('SELECT * FROM payroll_records ORDER BY id DESC');
    return res.rows;
  }

  async findById(id: number): Promise<PayrollRecord | null> {
    const res = await pool.query<PayrollRecord>('SELECT * FROM payroll_records WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async findByTripId(tripId: number): Promise<PayrollRecord | null> {
    const res = await pool.query<PayrollRecord>('SELECT * FROM payroll_records WHERE trip_id = $1', [tripId]);
    return res.rows[0] || null;
  }

  async findByDriverId(driverId: number): Promise<PayrollRecord[]> {
    const res = await pool.query<PayrollRecord>('SELECT * FROM payroll_records WHERE driver_id = $1 ORDER BY id DESC', [driverId]);
    return res.rows;
  }

  async createRecord(data: Partial<PayrollRecord>, client?: PoolClient): Promise<PayrollRecord> {
    const platformAmount = data.platform_amount !== undefined ? data.platform_amount : (data.company_amount || 0);
    const query = `
      INSERT INTO payroll_records (
        trip_id, driver_id, company_id, trip_amount, applied_rate,
        driver_amount, company_amount, platform_amount, total_amount, payment_status, payout_status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (trip_id) DO UPDATE
      SET driver_id = EXCLUDED.driver_id,
          company_id = EXCLUDED.company_id,
          trip_amount = EXCLUDED.trip_amount,
          applied_rate = EXCLUDED.applied_rate,
          driver_amount = EXCLUDED.driver_amount,
          company_amount = EXCLUDED.company_amount,
          platform_amount = EXCLUDED.platform_amount,
          total_amount = EXCLUDED.total_amount,
          payment_status = EXCLUDED.payment_status,
          payout_status = EXCLUDED.payout_status,
          updated_at = NOW()
      RETURNING *
    `;
    const runner = client || pool;
    const res = await runner.query<PayrollRecord>(query, [
      data.trip_id,
      data.driver_id,
      data.company_id,
      data.trip_amount,
      data.applied_rate,
      data.driver_amount,
      data.company_amount,
      platformAmount,
      data.total_amount,
      data.payment_status || 'pending',
      data.payout_status || 'credited',
    ]);
    return res.rows[0];
  }

  async createRecordWithClient(client: PoolClient, data: Partial<PayrollRecord>): Promise<PayrollRecord> {
    return this.createRecord(data, client);
  }

  async findPayrollByCompanyId(companyId: number): Promise<Payroll[]> {
    const res = await pool.query<Payroll>(
      'SELECT * FROM payroll WHERE company_id = $1 ORDER BY payroll_month DESC, id DESC',
      [companyId],
    );
    return res.rows;
  }

  async createPayroll(data: Partial<Payroll>): Promise<Payroll> {
    const basic = data.basic_salary || 0;
    const allowances = data.allowances || 0;
    const deductions = data.deductions || 0;
    const netSalary = data.net_salary !== undefined ? data.net_salary : (basic + allowances - deductions);

    const query = `
      INSERT INTO payroll (company_id, employee_id, basic_salary, allowances, deductions, net_salary, payroll_month, payment_status, payment_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const res = await pool.query<Payroll>(query, [
      data.company_id,
      data.employee_id,
      basic,
      allowances,
      deductions,
      netSalary,
      data.payroll_month,
      data.payment_status || 'pending',
      data.payment_date || null,
    ]);
    return res.rows[0];
  }
}

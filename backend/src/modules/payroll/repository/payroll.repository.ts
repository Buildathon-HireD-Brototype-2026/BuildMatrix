import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { PayrollRecord } from '../model/payroll.model';

@Injectable()
export class PayrollRepository {
  async findAll(): Promise<PayrollRecord[]> {
    const res = await pool.query<PayrollRecord>('SELECT * FROM payroll_records ORDER BY id DESC');
    return res.rows;
  }

  async findByTripId(tripId: number): Promise<PayrollRecord | null> {
    const res = await pool.query<PayrollRecord>('SELECT * FROM payroll_records WHERE trip_id = $1', [tripId]);
    return res.rows[0] || null;
  }

  async findByDriverId(driverId: number): Promise<PayrollRecord[]> {
    const res = await pool.query<PayrollRecord>('SELECT * FROM payroll_records WHERE driver_id = $1 ORDER BY id DESC', [driverId]);
    return res.rows;
  }

  async createRecord(data: Partial<PayrollRecord>): Promise<PayrollRecord> {
    const query = `
      INSERT INTO payroll_records (trip_id, driver_id, company_id, trip_amount, applied_rate, driver_amount, company_amount, total_amount, payment_status, payout_status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', 'credited')
      RETURNING *
    `;
    const res = await pool.query<PayrollRecord>(query, [
      data.trip_id,
      data.driver_id,
      data.company_id,
      data.trip_amount,
      data.applied_rate,
      data.driver_amount,
      data.company_amount,
      data.total_amount,
    ]);
    return res.rows[0];
  }
}

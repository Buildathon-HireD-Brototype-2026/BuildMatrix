import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Order } from '../model/orders.model';

@Injectable()
export class OrdersRepository {
  async findAll(): Promise<Order[]> {
    const res = await pool.query<Order>('SELECT * FROM orders ORDER BY id DESC');
    return res.rows;
  }

  async findById(id: number): Promise<Order | null> {
    const res = await pool.query<Order>('SELECT * FROM orders WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async findByCompanyId(companyId: number): Promise<Order[]> {
    const res = await pool.query<Order>('SELECT * FROM orders WHERE company_id = $1 ORDER BY id DESC', [companyId]);
    return res.rows;
  }

  async create(data: Partial<Order>): Promise<Order> {
    const query = `
      INSERT INTO orders (company_id, pickup_location, drop_location, requested_date, requested_time, vehicle_type, passenger_count, estimated_amount, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'received')
      RETURNING *
    `;
    const values = [
      data.company_id,
      data.pickup_location,
      data.drop_location,
      data.requested_date,
      data.requested_time,
      data.vehicle_type || null,
      data.passenger_count || 1,
      data.estimated_amount || null,
    ];
    const res = await pool.query<Order>(query, values);
    return res.rows[0];
  }

  async updateStatus(id: number, status: string, rejectionReason?: string): Promise<Order | null> {
    const query = `
      UPDATE orders
      SET status = $1, rejection_reason = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;
    const res = await pool.query<Order>(query, [status, rejectionReason || null, id]);
    return res.rows[0] || null;
  }
}

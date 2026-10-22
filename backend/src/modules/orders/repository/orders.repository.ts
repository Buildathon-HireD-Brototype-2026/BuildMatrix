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
      INSERT INTO orders (
        company_id, pickup_location, drop_location, requested_date, requested_time,
        vehicle_type, passenger_count, estimated_amount, estimated_duration_minutes,
        estimated_distance_km, contact_person, contact_phone, receiver_phone, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'received')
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
      data.estimated_duration_minutes || null,
      data.estimated_distance_km || null,
      data.contact_person || null,
      data.contact_phone || null,
      data.receiver_phone || null,
    ];
    const res = await pool.query<Order>(query, values);
    return res.rows[0];
  }

  async updateStatus(
    id: number,
    status: string,
    rejectionReason?: string,
    rejectedBy?: number,
  ): Promise<Order | null> {
    const query = `
      UPDATE orders
      SET status = $1,
          rejection_reason = $2,
          rejected_by = $3,
          rejected_at = CASE WHEN $1 = 'rejected' THEN NOW() ELSE rejected_at END,
          updated_at = NOW()
      WHERE id = $4
      RETURNING *
    `;
    const res = await pool.query<Order>(query, [
      status,
      rejectionReason || null,
      rejectedBy || null,
      id,
    ]);
    return res.rows[0] || null;
  }
}

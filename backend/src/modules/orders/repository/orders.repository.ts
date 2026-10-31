import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Order } from '../model/orders.model';
import { generateReferenceCode } from '../../../shared/utils/reference-code.util';

export interface OrderListResult {
  orders: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminOrderFilters {
  status?: string;
  source?: string;
  search?: string;
  /** 'pickup_time' (default) | 'recently_created' */
  sort?: string;
}

export interface CompanyOrderFilters {
  status?: string;
  from_date?: string;
  to_date?: string;
  page?: number;
  limit?: number;
}

function mapOrderRow(row: any): Order {
  if (!row) return row;
  return {
    ...row,
    source: row.source || 'portal',
    estimated_amount: row.estimated_amount != null ? Number(row.estimated_amount) : row.estimated_amount,
    estimated_distance_km: row.estimated_distance_km != null ? Number(row.estimated_distance_km) : row.estimated_distance_km,
    estimated_duration_minutes: row.estimated_duration_minutes != null ? Number(row.estimated_duration_minutes) : row.estimated_duration_minutes,
  };
}

@Injectable()
export class OrdersRepository {
  // ─────────────────────────────────────────────
  // ADMIN METHODS
  // ─────────────────────────────────────────────

  async findAll(filters: AdminOrderFilters = {}): Promise<Order[]> {
    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (filters.status && filters.status !== 'all') {
      conditions.push(`o.status = ${idx++}`);
      values.push(filters.status);
    }

    if (filters.source && filters.source !== 'all') {
      conditions.push(`o.source = ${idx++}`);
      values.push(filters.source);
    }

    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim().toLowerCase()}%`;
      conditions.push(
        `(LOWER(c.name) LIKE $${idx} OR LOWER(o.pickup_location) LIKE $${idx} OR LOWER(o.drop_location) LIKE $${idx} OR o.id::text LIKE $${idx} OR LOWER(o.order_number) LIKE $${idx})`,
      );
      values.push(q);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Sorting strategy:
    // 'pickup_time' (default): scheduled_at ASC NULLS LAST, then created_at ASC
    // 'recently_created': created_at DESC
    const sortClause =
      filters.sort === 'recently_created'
        ? 'ORDER BY o.created_at DESC, o.id DESC'
        : 'ORDER BY o.scheduled_at ASC NULLS LAST, o.created_at ASC, o.id ASC';

    const res = await pool.query<Order>(
      `SELECT o.*, c.name AS company_name, c.email AS company_email, c.phone AS company_phone
       FROM orders o
       LEFT JOIN companies c ON o.company_id = c.id
       ${where}
       ${sortClause}`,
      values,
    );
    return res.rows.map(mapOrderRow);
  }

  async findById(idOrNumber: number | string): Promise<Order | null> {
    const isNum = !isNaN(Number(idOrNumber));
    const where = isNum ? '(o.id::text = $1 OR o.order_number = $1)' : 'o.order_number = $1';
    const res = await pool.query<Order>(
      `SELECT o.*, c.name AS company_name, c.email AS company_email, c.phone AS company_phone
       FROM orders o
       LEFT JOIN companies c ON o.company_id = c.id
       WHERE ${where}`,
      [String(idOrNumber)],
    );
    return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
  }

  async findByCompanyId(companyId: number): Promise<Order[]> {
    const res = await pool.query<Order>(
      'SELECT * FROM orders WHERE company_id = $1 ORDER BY created_at DESC',
      [companyId],
    );
    return res.rows.map(mapOrderRow);
  }

  async create(data: Partial<Order>): Promise<Order> {
    const orderNumber = data.order_number || generateReferenceCode('ORD');
    const source = data.source || 'portal';
    const query = `
      INSERT INTO orders (
        order_number, company_id, pickup_location, drop_location, requested_date, requested_time,
        vehicle_type, passenger_count, estimated_amount, estimated_duration_minutes,
        estimated_distance_km, contact_person, contact_phone, receiver_phone,
        notes, scheduled_at, status, source
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'received', $17)
      RETURNING *
    `;
    const values = [
      orderNumber,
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
      data.notes || null,
      data.scheduled_at || null,
      source,
    ];
    const res = await pool.query<Order>(query, values);
    return mapOrderRow(res.rows[0]);
  }

  async updateStatus(
    id: number | string,
    status: string,
    rejectionReason?: string,
    rejectedBy?: number,
    overrides?: {
      pickup_location?: string;
      drop_location?: string;
      estimated_distance_km?: number;
      estimated_duration_minutes?: number;
    },
  ): Promise<Order | null> {
    const isRejected = status === 'rejected';
    const isNum = !isNaN(Number(id));
    const setClauses = [
      'status = $1::varchar',
      'rejection_reason = $2::text',
      'rejected_by = $3::bigint',
      `rejected_at = ${isRejected ? 'NOW()' : 'NULL'}`,
      'updated_at = NOW()',
    ];
    const values: any[] = [
      status,
      isRejected ? (rejectionReason || null) : null,
      isRejected ? (rejectedBy ? Number(rejectedBy) : null) : null,
    ];
    let idx = 4;

    if (overrides?.pickup_location !== undefined) {
      setClauses.push(`pickup_location = $${idx++}`);
      values.push(overrides.pickup_location);
    }
    if (overrides?.drop_location !== undefined) {
      setClauses.push(`drop_location = $${idx++}`);
      values.push(overrides.drop_location);
    }
    if (overrides?.estimated_distance_km !== undefined) {
      setClauses.push(`estimated_distance_km = $${idx++}`);
      values.push(overrides.estimated_distance_km);
    }
    if (overrides?.estimated_duration_minutes !== undefined) {
      setClauses.push(`estimated_duration_minutes = $${idx++}`);
      values.push(overrides.estimated_duration_minutes);
    }

    const whereId = isNum ? `(id::text = $${idx} OR order_number = $${idx})` : `order_number = $${idx}`;
    values.push(String(id));

    const query = `
      UPDATE orders
      SET ${setClauses.join(', ')}
      WHERE ${whereId}
      RETURNING *
    `;
    const res = await pool.query<Order>(query, values);
    return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
  }

  // ─────────────────────────────────────────────
  // COMPANY-FACING METHODS (BE-201)
  // ─────────────────────────────────────────────

  async findByCompanyIdPaginated(
    companyId: number,
    filters: CompanyOrderFilters,
  ): Promise<OrderListResult> {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['company_id = $1'];
    const values: any[] = [companyId];
    let idx = 2;

    if (filters.status) {
      conditions.push(`status = $${idx++}`);
      values.push(filters.status);
    }
    if (filters.from_date) {
      conditions.push(`requested_date >= $${idx++}`);
      values.push(filters.from_date);
    }
    if (filters.to_date) {
      conditions.push(`requested_date <= $${idx++}`);
      values.push(filters.to_date);
    }

    const where = conditions.join(' AND ');

    const countRes = await pool.query<{ total: string }>(
      `SELECT COUNT(*)::int AS total FROM orders WHERE ${where}`,
      values,
    );
    const total = Number(countRes.rows[0]?.total ?? 0);

    const dataRes = await pool.query<Order>(
      `SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      [...values, limit, offset],
    );

    return {
      orders: dataRes.rows.map(mapOrderRow),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findByIdAndCompanyId(orderIdOrNumber: number | string, companyId: number): Promise<Order | null> {
    const isNum = !isNaN(Number(orderIdOrNumber));
    const where = isNum
      ? '(o.id::text = $1 OR o.order_number = $1) AND o.company_id = $2'
      : 'o.order_number = $1 AND o.company_id = $2';
    const res = await pool.query<Order>(
      `SELECT o.*,
              t.trip_id,
              t.trip_number,
              t.trip_status,
              t.closing_otp
       FROM orders o
       LEFT JOIN LATERAL (
         SELECT id AS trip_id, trip_number, status AS trip_status, closing_otp
         FROM trips
         WHERE order_id = o.id
         ORDER BY id DESC
         LIMIT 1
       ) t ON true
       WHERE ${where}`,
      [String(orderIdOrNumber), companyId],
    );
    return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
  }

  async updateOrderFields(
    orderIdOrNumber: number | string,
    companyId: number,
    data: {
      pickup_location?: string;
      drop_location?: string;
      requested_date?: string;
      requested_time?: string;
      scheduled_at?: string | null;
      vehicle_type?: string;
      passenger_count?: number;
      contact_person?: string;
      contact_phone?: string;
      receiver_phone?: string;
      notes?: string;
      estimated_distance_km?: number;
      estimated_duration_minutes?: number;
    },
  ): Promise<Order | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    const setField = (col: string, val: any) => {
      fields.push(`${col} = $${idx++}`);
      values.push(val);
    };

    if (data.pickup_location !== undefined) setField('pickup_location', data.pickup_location);
    if (data.drop_location !== undefined) setField('drop_location', data.drop_location);
    if (data.requested_date !== undefined) setField('requested_date', data.requested_date);
    if (data.requested_time !== undefined) setField('requested_time', data.requested_time);
    if (data.scheduled_at !== undefined) setField('scheduled_at', data.scheduled_at);
    if (data.vehicle_type !== undefined) setField('vehicle_type', data.vehicle_type);
    if (data.passenger_count !== undefined) setField('passenger_count', data.passenger_count);
    if (data.contact_person !== undefined) setField('contact_person', data.contact_person);
    if (data.contact_phone !== undefined) setField('contact_phone', data.contact_phone);
    if (data.receiver_phone !== undefined) setField('receiver_phone', data.receiver_phone);
    if (data.notes !== undefined) setField('notes', data.notes);
    if (data.estimated_distance_km !== undefined) setField('estimated_distance_km', data.estimated_distance_km);
    if (data.estimated_duration_minutes !== undefined) setField('estimated_duration_minutes', data.estimated_duration_minutes);

    if (fields.length === 0) {
      return this.findByIdAndCompanyId(orderIdOrNumber, companyId);
    }

    fields.push(`updated_at = NOW()`);

    const isNum = !isNaN(Number(orderIdOrNumber));
    const whereId = isNum ? `(id::text = $${idx++} OR order_number = $${idx - 1})` : `order_number = $${idx++}`;

    const res = await pool.query<Order>(
      `UPDATE orders
       SET ${fields.join(', ')}
       WHERE ${whereId} AND company_id = $${idx++} AND status = 'received'
       RETURNING *`,
      [...values, String(orderIdOrNumber), companyId],
    );
    return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
  }

  async cancelOrder(
    orderIdOrNumber: number | string,
    companyId: number,
    cancelledBy: number,
    cancellationReason?: string,
  ): Promise<Order | null> {
    const isNum = !isNaN(Number(orderIdOrNumber));
    const whereId = isNum ? '(id::text = $3 OR order_number = $3)' : 'order_number = $3';
    const res = await pool.query<Order>(
      `UPDATE orders
       SET status = 'cancelled',
           cancelled_at = NOW(),
           cancelled_by = $1,
           cancellation_reason = $2,
           updated_at = NOW()
       WHERE ${whereId} AND company_id = $4 AND status = 'received'
       RETURNING *`,
      [cancelledBy, cancellationReason || null, String(orderIdOrNumber), companyId],
    );
    return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
  }

  async savePushToken(userId: number, token: string): Promise<void> {
    await pool.query(
      `UPDATE drivers SET expo_push_token = $1, updated_at = NOW() WHERE user_id = $2`,
      [token, userId],
    );
  }
}

import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Trip } from '../model/trips.model';

@Injectable()
export class TripsRepository {
  async findAll(): Promise<Trip[]> {
    const res = await pool.query<Trip>('SELECT * FROM trips ORDER BY id DESC');
    return res.rows;
  }

  async findById(id: number): Promise<Trip | null> {
    const res = await pool.query<Trip>('SELECT * FROM trips WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async findByOrderId(orderId: number): Promise<Trip | null> {
    const res = await pool.query<Trip>('SELECT * FROM trips WHERE order_id = $1 ORDER BY id DESC LIMIT 1', [orderId]);
    return res.rows[0] || null;
  }

  async findByDriverId(driverId: number): Promise<Trip[]> {
    const res = await pool.query<Trip>('SELECT * FROM trips WHERE driver_id = $1 ORDER BY id DESC', [driverId]);
    return res.rows;
  }

  async create(data: Partial<Trip>): Promise<Trip> {
    const initialStatus = data.driver_id ? 'assigned' : 'unassigned';
    const query = `
      INSERT INTO trips (
        order_id,
        driver_id,
        notes,
        trip_amount,
        status,
        eta,
        estimated_duration_minutes,
        estimated_distance_km
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [
      data.order_id,
      data.driver_id || null,
      data.notes || null,
      data.trip_amount,
      data.status || initialStatus,
      data.eta || null,
      data.estimated_duration_minutes || null,
      data.estimated_distance_km || null,
    ]);
    return res.rows[0];
  }

  async assignDriver(id: number, driverId: number, notes?: string): Promise<Trip | null> {
    const query = `
      UPDATE trips
      SET driver_id = $2,
          status = CASE WHEN status = 'unassigned' THEN 'assigned' ELSE status END,
          notes = COALESCE($3, notes),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [id, driverId, notes || null]);
    return res.rows[0] || null;
  }

  async startTrip(id: number, startSelfieUrl?: string): Promise<Trip | null> {
    const query = `
      UPDATE trips
      SET status = 'ongoing',
          start_time = NOW(),
          start_selfie_url = COALESCE($2, start_selfie_url),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [id, startSelfieUrl || null]);
    return res.rows[0] || null;
  }

  async completeTrip(id: number, closureSelfieUrl?: string): Promise<Trip | null> {
    const query = `
      UPDATE trips
      SET status = 'completed',
          end_time = NOW(),
          closure_selfie_url = COALESCE($2, closure_selfie_url),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [id, closureSelfieUrl || null]);
    return res.rows[0] || null;
  }
}

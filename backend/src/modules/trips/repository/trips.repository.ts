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

  async findByDriverId(driverId: number): Promise<Trip[]> {
    const res = await pool.query<Trip>('SELECT * FROM trips WHERE driver_id = $1 ORDER BY id DESC', [driverId]);
    return res.rows;
  }

  async create(data: Partial<Trip>): Promise<Trip> {
    const query = `
      INSERT INTO trips (order_id, driver_id, notes, trip_amount, status)
      VALUES ($1, $2, $3, $4, 'assigned')
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [
      data.order_id,
      data.driver_id,
      data.notes || null,
      data.trip_amount,
    ]);
    return res.rows[0];
  }

  async startTrip(id: number): Promise<Trip | null> {
    const query = `
      UPDATE trips
      SET status = 'ongoing', start_time = NOW(), updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [id]);
    return res.rows[0] || null;
  }

  async completeTrip(id: number): Promise<Trip | null> {
    const query = `
      UPDATE trips
      SET status = 'completed', end_time = NOW(), updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [id]);
    return res.rows[0] || null;
  }
}

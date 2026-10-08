import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Driver, DriverDocument } from '../model/drivers.model';

export interface DriverFullProfile {
  // From users table
  user_id: number;
  name: string;
  email: string;
  phone: string | null;
  user_status: string;
  // From drivers table
  driver_id: number;
  date_of_birth: string | null;
  license_number: string | null;
  license_expiry: string | null;
  license_types: string[];
  driver_status: string;
  driver_created_at: string;
}

@Injectable()
export class DriversRepository {
  async findAll(): Promise<Driver[]> {
    const res = await pool.query<Driver>('SELECT * FROM drivers ORDER BY id DESC');
    return res.rows;
  }

  async findById(id: number): Promise<Driver | null> {
    const res = await pool.query<Driver>('SELECT * FROM drivers WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async findByUserId(userId: number): Promise<Driver | null> {
    const res = await pool.query<Driver>('SELECT * FROM drivers WHERE user_id = $1', [userId]);
    return res.rows[0] || null;
  }

  /**
   * Returns a rich profile object joining users + drivers for a given user_id.
   * Used by GET /api/v1/driver/profile.
   */
  async findFullProfileByUserId(userId: number): Promise<DriverFullProfile | null> {
    const query = `
      SELECT
        u.id        AS user_id,
        u.name,
        u.email,
        u.phone,
        u.status    AS user_status,
        d.id        AS driver_id,
        d.date_of_birth,
        d.license_number,
        d.license_expiry,
        d.license_types,
        d.status    AS driver_status,
        d.created_at AS driver_created_at
      FROM users u
      INNER JOIN drivers d ON d.user_id = u.id
      WHERE u.id = $1
      LIMIT 1
    `;
    const res = await pool.query<DriverFullProfile>(query, [userId]);
    return res.rows[0] || null;
  }

  /**
   * Partially updates driver profile across both users and drivers tables.
   * Only non-undefined fields are written. Runs as a single DB transaction.
   */
  async updateByUserId(
    userId: number,
    userFields: { name?: string },
    driverFields: {
      date_of_birth?: string;
      license_number?: string;
      license_expiry?: string;
      license_types?: string[];
    },
  ): Promise<DriverFullProfile | null> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Patch users table if name was supplied
      if (userFields.name !== undefined) {
        await client.query(
          'UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2',
          [userFields.name, userId],
        );
      }

      // Build dynamic SET clause for drivers table
      const driverUpdates: string[] = [];
      const driverValues: any[] = [];
      let idx = 1;

      if (driverFields.date_of_birth !== undefined) {
        driverUpdates.push(`date_of_birth = $${idx++}`);
        driverValues.push(driverFields.date_of_birth);
      }
      if (driverFields.license_number !== undefined) {
        driverUpdates.push(`license_number = $${idx++}`);
        driverValues.push(driverFields.license_number);
      }
      if (driverFields.license_expiry !== undefined) {
        driverUpdates.push(`license_expiry = $${idx++}`);
        driverValues.push(driverFields.license_expiry);
      }
      if (driverFields.license_types !== undefined) {
        driverUpdates.push(`license_types = $${idx++}`);
        driverValues.push(driverFields.license_types);
      }

      if (driverUpdates.length > 0) {
        driverUpdates.push(`updated_at = NOW()`);
        driverValues.push(userId);
        await client.query(
          `UPDATE drivers SET ${driverUpdates.join(', ')} WHERE user_id = $${idx}`,
          driverValues,
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return this.findFullProfileByUserId(userId);
  }

  async create(data: Partial<Driver>): Promise<Driver> {
    const query = `
      INSERT INTO drivers (user_id, date_of_birth, license_number, license_expiry, license_types, status)
      VALUES ($1, $2, $3, $4, $5, 'pending')
      RETURNING *
    `;
    const res = await pool.query<Driver>(query, [
      data.user_id,
      data.date_of_birth || null,
      data.license_number || null,
      data.license_expiry || null,
      data.license_types || ['car'],
    ]);
    return res.rows[0];
  }

  async findDocuments(driverId: number): Promise<DriverDocument[]> {
    const res = await pool.query<DriverDocument>(
      'SELECT * FROM driver_documents WHERE driver_id = $1 ORDER BY id DESC',
      [driverId],
    );
    return res.rows;
  }

  async findDocumentById(documentId: number): Promise<DriverDocument | null> {
    const res = await pool.query<DriverDocument>(
      'SELECT * FROM driver_documents WHERE id = $1',
      [documentId],
    );
    return res.rows[0] || null;
  }

  async addDocument(driverId: number, data: Partial<DriverDocument>): Promise<DriverDocument> {
    const query = `
      INSERT INTO driver_documents (driver_id, document_type, document_url, original_filename, stored_filename, mime_type, file_size, expiry_date, verification_status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
      RETURNING *
    `;
    const res = await pool.query<DriverDocument>(query, [
      driverId,
      data.document_type,
      data.document_url || data.stored_filename || '',
      data.original_filename || null,
      data.stored_filename || null,
      data.mime_type || null,
      data.file_size || null,
      data.expiry_date || null,
    ]);
    return res.rows[0];
  }
}

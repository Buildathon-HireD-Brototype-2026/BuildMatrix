import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Driver, DriverDocument } from '../model/drivers.model';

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


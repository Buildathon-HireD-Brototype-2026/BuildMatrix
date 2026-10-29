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
  kyc_status: string;
  rejection_reason?: string | null;
  driver_created_at: string;
}

@Injectable()
export class DriversRepository {
  async findAll(): Promise<Driver[]> {
    const res = await pool.query<Driver>('SELECT * FROM drivers ORDER BY id DESC');
    return res.rows;
  }

  async findAllFleet(status?: string, search?: string): Promise<any[]> {
    let query = `
      SELECT
        d.id,
        d.user_id,
        d.status,
        d.license_number,
        d.license_expiry,
        d.license_types,
        d.address,
        d.date_of_birth,
        d.rejection_reason,
        d.submitted_at,
        d.created_at,
        d.updated_at,
        u.name,
        u.phone,
        u.email,
        u.status AS user_status
      FROM drivers d
      INNER JOIN users u ON u.id = d.user_id
      WHERE 1=1
    `;
    const values: any[] = [];
    let idx = 1;

    if (status && status !== 'all') {
      if (status === 'blocked') {
        query += ` AND (d.status = 'blocked' OR d.status = 'suspended' OR u.status = 'blocked' OR u.status = 'suspended')`;
      } else {
        query += ` AND d.status = $${idx++}`;
        values.push(status);
      }
    }

    if (search && search.trim() !== '') {
      query += ` AND (u.name ILIKE $${idx} OR u.phone ILIKE $${idx} OR d.license_number ILIKE $${idx} OR u.email ILIKE $${idx})`;
      values.push(`%${search.trim()}%`);
      idx++;
    }

    query += ' ORDER BY d.id DESC';
    const res = await pool.query(query, values);
    return res.rows;
  }

  async updateDriverStatus(
    driverId: number,
    status: 'active' | 'blocked' | 'suspended' | 'inactive',
    reason?: string,
  ): Promise<any> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const driverRes = await client.query(
        `UPDATE drivers
         SET status = $1,
             rejection_reason = $2,
             updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [status, reason || null, driverId],
      );

      const driver = driverRes.rows[0];
      if (!driver) {
        await client.query('ROLLBACK');
        return null;
      }

      // Sync status in users table
      await client.query(
        `UPDATE users
         SET status = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [status, driver.user_id],
      );

      // If blocked, suspended, or inactive, revoke all active refresh tokens for this driver user
      if (status === 'blocked' || status === 'suspended' || status === 'inactive') {
        await client.query(
          `UPDATE refresh_tokens
           SET revoked = TRUE, updated_at = NOW()
           WHERE user_id = $1`,
          [driver.user_id],
        );
      }

      await client.query('COMMIT');
      return driver;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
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
        d.status    AS kyc_status,
        d.rejection_reason,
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

  /**
   * KYC: Gets full KYC state for authenticated driver user, auto-creating a driver profile if missing.
   */
  async getOrCreateKycStateByUserId(userId: number): Promise<any> {
    let driver = await this.findByUserId(userId);
    if (!driver) {
      const res = await pool.query<Driver>(
        `INSERT INTO drivers (user_id, status, kyc_current_step)
         VALUES ($1, 'onboarding', 1)
         RETURNING *`,
        [userId],
      );
      driver = res.rows[0];
    }

    const userRes = await pool.query('SELECT id, name, email, phone, status FROM users WHERE id = $1', [userId]);
    const user = userRes.rows[0] || {};

    const docsRes = await pool.query(
      `SELECT id, document_type, document_url, back_document_url, document_number, expiry_date, issue_date, verification_status, rejection_note
       FROM driver_documents
       WHERE driver_id = $1
       ORDER BY id ASC`,
      [driver.id],
    );

    return {
      driver_id: driver.id,
      user_id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: driver.status,
      kyc_current_step: (driver as any).kyc_current_step || 1,
      rejection_reason: (driver as any).rejection_reason || null,
      rejected_fields: (driver as any).rejected_fields || [],
      date_of_birth: driver.date_of_birth || null,
      gender: (driver as any).gender || null,
      address: (driver as any).address || null,
      selfie_url: (driver as any).selfie_url || null,
      nominee_name: (driver as any).nominee_name || null,
      nominee_relation: (driver as any).nominee_relation || (driver as any).nominee_relationship || null,
      nominee_relationship: (driver as any).nominee_relation || (driver as any).nominee_relationship || null,
      nominee_dob: (driver as any).nominee_dob || null,
      nominee_id_type: (driver as any).nominee_id_type || null,
      nominee_id_url: (driver as any).nominee_id_url || null,
      nominee_id_number: (driver as any).nominee_id_number || null,
      nominee_phone: (driver as any).nominee_phone || null,
      submitted_at: (driver as any).submitted_at || null,
      reviewed_at: (driver as any).reviewed_at || null,
      documents: docsRes.rows,
    };
  }

  /**
   * KYC Step 1: Save personal details
   */
  async saveKycPersonal(
    userId: number,
    dateOfBirth: string,
    gender?: string,
    address?: string,
    name?: string,
  ): Promise<any> {
    await pool.query(
      `INSERT INTO drivers (user_id, status, kyc_current_step)
       VALUES ($1, 'onboarding', 1)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId],
    );

    if (name && name.trim()) {
      await pool.query(`UPDATE users SET name = $1 WHERE id = $2`, [name.trim(), userId]);
    }

    const res = await pool.query(
      `UPDATE drivers
       SET date_of_birth = $1,
           gender = $2,
           address = $3,
           kyc_current_step = GREATEST(kyc_current_step, 2),
           updated_at = NOW()
       WHERE user_id = $4
       RETURNING *`,
      [dateOfBirth, gender || null, address || null, userId],
    );
    return res.rows[0];
  }

  /**
   * KYC Step 2: Save selfie photo URL
   */
  async saveKycSelfie(userId: number, selfieUrl: string): Promise<any> {
    const res = await pool.query(
      `UPDATE drivers
       SET selfie_url = $1,
           kyc_current_step = GREATEST(kyc_current_step, 3),
           updated_at = NOW()
       WHERE user_id = $2
       RETURNING *`,
      [selfieUrl, userId],
    );
    return res.rows[0];
  }

  /**
   * KYC Step 3: Upsert core document (sub-steps 3.1 to 3.4)
   */
  async saveKycDocument(
    userId: number,
    docType: string,
    data: {
      front_image_url: string;
      back_image_url?: string;
      document_number?: string;
      expiry_date?: string;
      issue_date?: string;
      license_types?: string[];
    },
  ): Promise<any> {
    const driver = await this.findByUserId(userId);
    if (!driver) throw new Error('Driver profile not found');

    // Delete existing document of this type if any, to keep latest clean version
    await pool.query(
      'DELETE FROM driver_documents WHERE driver_id = $1 AND document_type = $2',
      [driver.id, docType],
    );

    const docRes = await pool.query(
      `INSERT INTO driver_documents (driver_id, document_type, document_url, back_document_url, document_number, expiry_date, issue_date, verification_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING *`,
      [
        driver.id,
        docType,
        data.front_image_url,
        data.back_image_url || null,
        data.document_number || null,
        data.expiry_date || null,
        data.issue_date || null,
      ],
    );

    // If driving licence, also update drivers table columns
    if (docType === 'driving_licence') {
      await pool.query(
        `UPDATE drivers
         SET license_number = $1,
             license_expiry = $2,
             license_types = COALESCE($3, license_types),
             updated_at = NOW()
         WHERE id = $4`,
        [
          data.document_number || null,
          data.expiry_date || null,
          data.license_types && data.license_types.length > 0 ? data.license_types : null,
          driver.id,
        ],
      );
    }

    // Check if all 4 core documents are uploaded
    const countRes = await pool.query(
      `SELECT COUNT(DISTINCT document_type)::int AS count
       FROM driver_documents
       WHERE driver_id = $1 AND document_type IN ('driving_licence', 'identity_card', 'pan_card', 'police_clearance')`,
      [driver.id],
    );

    if (countRes.rows[0]?.count >= 4) {
      await pool.query(
        `UPDATE drivers SET kyc_current_step = GREATEST(kyc_current_step, 4), updated_at = NOW() WHERE id = $1`,
        [driver.id],
      );
    }

    return docRes.rows[0];
  }

  /**
   * KYC Step 4: Save Nominee details
   */
  async saveKycNominee(
    userId: number,
    data: {
      nominee_name: string;
      nominee_relation: string;
      nominee_dob?: string;
      nominee_id_type?: string;
      nominee_id_url?: string;
      nominee_id_number?: string;
      nominee_phone?: string;
    },
  ): Promise<any> {
    const res = await pool.query(
      `UPDATE drivers
       SET nominee_name = $1,
           nominee_relation = $2,
           nominee_dob = $3,
           nominee_id_type = $4,
           nominee_id_url = $5,
           nominee_id_number = $6,
           nominee_phone = $7,
           kyc_current_step = GREATEST(kyc_current_step, 5),
           updated_at = NOW()
       WHERE user_id = $8
       RETURNING *`,
      [
        data.nominee_name || (data as any).nomineeName,
        data.nominee_relation || (data as any).nomineeRelation || (data as any).nominee_relationship || (data as any).nomineeRelationship,
        data.nominee_dob || (data as any).nomineeDob || null,
        data.nominee_id_type || (data as any).nomineeIdType || null,
        data.nominee_id_url || (data as any).nomineeIdUrl || null,
        data.nominee_id_number || (data as any).nomineeIdNumber || null,
        data.nominee_phone || (data as any).nomineePhone || null,
        userId,
      ],
    );
    return res.rows[0];
  }

  /**
   * KYC Step 5: Final Submission with strict verification
   */
  async submitKyc(userId: number): Promise<any> {
    const driver = await this.findByUserId(userId);
    if (!driver) throw new Error('Driver profile not found');

    const docsRes = await pool.query(
      `SELECT document_type FROM driver_documents WHERE driver_id = $1`,
      [driver.id],
    );
    const uploadedTypes = new Set(docsRes.rows.map((r) => r.document_type));

    // Mandatory document checks
    const missing: string[] = [];
    if (!uploadedTypes.has('driving_licence')) missing.push('Driving Licence');
    if (!uploadedTypes.has('identity_card')) missing.push('Identity Card (Aadhaar/Voter ID)');
    if (!uploadedTypes.has('pan_card')) missing.push('PAN Card');
    if (!uploadedTypes.has('police_clearance')) missing.push('Police Clearance Certificate (PCC)');
    if (!(driver as any).selfie_url) missing.push('Profile Selfie');
    if (!(driver as any).nominee_name) missing.push('Nominee Details');

    if (missing.length > 0) {
      throw new Error(`Cannot submit KYC. Missing mandatory items: ${missing.join(', ')}`);
    }

    const res = await pool.query(
      `UPDATE drivers
       SET status = 'under_review',
           submitted_at = NOW(),
           rejection_reason = NULL,
           rejected_fields = '{}',
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [driver.id],
    );

    return res.rows[0];
  }

  /**
   * Admin: Get queue of pending KYC drivers (under_review status only)
   */
  async getAdminKycQueue(page: number = 1, limit: number = 20): Promise<{ drivers: any[]; total: number }> {
    const offset = (page - 1) * limit;

    const totalRes = await pool.query(
      `SELECT COUNT(*)::int AS total FROM drivers WHERE status = 'under_review'`,
    );
    const total = totalRes.rows[0]?.total || 0;

    const res = await pool.query(
      `SELECT
         d.id,
         d.id AS driver_id,
         d.user_id,
         u.name,
         u.email,
         u.phone,
         d.status,
         d.kyc_current_step,
         d.submitted_at,
         d.rejection_reason,
         d.created_at
       FROM drivers d
       INNER JOIN users u ON u.id = d.user_id
       WHERE d.status = 'under_review'
       ORDER BY
         COALESCE(d.submitted_at, d.created_at) ASC,
         d.id ASC
       LIMIT $1 OFFSET $2`,
      [limit, offset],
    );

    return { drivers: res.rows, total };
  }

  /**
   * Admin: Get driver's complete dossier
   */
  async getAdminKycDossier(driverId: number): Promise<any> {
    const res = await pool.query(
      `SELECT
         d.*,
         u.name,
         u.email,
         u.phone,
         u.status AS user_status
       FROM drivers d
       INNER JOIN users u ON u.id = d.user_id
       WHERE d.id = $1`,
      [driverId],
    );
    if (!res.rows[0]) return null;

    const docsRes = await pool.query(
      `SELECT * FROM driver_documents WHERE driver_id = $1 ORDER BY id ASC`,
      [driverId],
    );

    const row = res.rows[0];
    return {
      ...row,
      id: Number(row.id),
      driver_id: Number(row.id),
      nominee_relation: row.nominee_relation || row.nominee_relationship || null,
      nominee_relationship: row.nominee_relation || row.nominee_relationship || null,
      nominee_phone: row.nominee_phone || null,
      documents: docsRes.rows,
    };
  }

  /**
   * Admin: Approve KYC
   */
  async adminApproveKyc(driverId: number, adminId: number): Promise<any> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const driverRes = await client.query(
        `UPDATE drivers
         SET status = 'active',
             reviewed_at = NOW(),
             reviewed_by = $1,
             rejection_reason = NULL,
             rejected_fields = '{}',
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [adminId, driverId],
      );

      // Approve all driver documents
      await client.query(
        `UPDATE driver_documents
         SET verification_status = 'approved',
             updated_at = NOW()
         WHERE driver_id = $1`,
        [driverId],
      );

      await client.query('COMMIT');
      return driverRes.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Admin: Reject KYC with specific reason and fields
   */
  async adminRejectKyc(
    driverId: number,
    adminId: number,
    rejectionReason: string,
    rejectedFields: string[],
  ): Promise<any> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const driverRes = await client.query(
        `UPDATE drivers
         SET status = 'rejected',
             rejection_reason = $1,
             rejected_fields = $2,
             reviewed_at = NOW(),
             reviewed_by = $3,
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [rejectionReason, rejectedFields, adminId, driverId],
      );

      // Flag rejected documents if any match
      if (rejectedFields.length > 0) {
        await client.query(
          `UPDATE driver_documents
           SET verification_status = 'rejected',
               rejection_note = $1,
               updated_at = NOW()
           WHERE driver_id = $2 AND document_type = ANY($3::text[])`,
          [rejectionReason, driverId, rejectedFields],
        );
      }

      await client.query('COMMIT');
      return driverRes.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Save Expo push notification token for a driver (upsert by user_id)
   */
  async savePushToken(userId: number, token: string): Promise<void> {
    await pool.query(
      `UPDATE drivers SET expo_push_token = $1, updated_at = NOW() WHERE user_id = $2`,
      [token, userId],
    );
  }

  /**
   * Driver Availability Calendar CRUD
   */
  async findAvailabilitySlots(
    driverId: number,
    startDate?: string,
    endDate?: string,
  ): Promise<any[]> {
    let query = `
      SELECT id, driver_id, date::text as date, start_time::text as start_time, end_time::text as end_time,
             status, notes, created_at, updated_at
      FROM driver_availability
      WHERE driver_id = $1
    `;
    const params: any[] = [driverId];

    if (startDate) {
      params.push(startDate);
      query += ` AND date >= $${params.length}::date`;
    }
    if (endDate) {
      params.push(endDate);
      query += ` AND date <= $${params.length}::date`;
    }

    query += ` ORDER BY date ASC, start_time ASC`;

    const res = await pool.query(query, params);
    return res.rows;
  }

  async findAvailabilitySlotById(id: number): Promise<any | null> {
    const res = await pool.query(
      `SELECT id, driver_id, date::text as date, start_time::text as start_time, end_time::text as end_time,
              status, notes, created_at, updated_at
       FROM driver_availability
       WHERE id = $1`,
      [id],
    );
    return res.rows[0] || null;
  }

  async createAvailabilitySlot(
    driverId: number,
    date: string,
    startTime: string,
    endTime: string,
    status: string = 'available',
    notes?: string,
  ): Promise<any> {
    const res = await pool.query(
      `INSERT INTO driver_availability (driver_id, date, start_time, end_time, status, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, driver_id, date::text as date, start_time::text as start_time, end_time::text as end_time,
                 status, notes, created_at, updated_at`,
      [driverId, date, startTime, endTime, status, notes || null],
    );
    return res.rows[0];
  }

  async updateAvailabilitySlot(
    id: number,
    driverId: number,
    fields: {
      date?: string;
      start_time?: string;
      end_time?: string;
      status?: string;
      notes?: string;
    },
  ): Promise<any | null> {
    const updates: string[] = [];
    const values: any[] = [id, driverId];

    if (fields.date !== undefined) {
      values.push(fields.date);
      updates.push(`date = $${values.length}`);
    }
    if (fields.start_time !== undefined) {
      values.push(fields.start_time);
      updates.push(`start_time = $${values.length}`);
    }
    if (fields.end_time !== undefined) {
      values.push(fields.end_time);
      updates.push(`end_time = $${values.length}`);
    }
    if (fields.status !== undefined) {
      values.push(fields.status);
      updates.push(`status = $${values.length}`);
    }
    if (fields.notes !== undefined) {
      values.push(fields.notes);
      updates.push(`notes = $${values.length}`);
    }

    if (updates.length === 0) {
      return this.findAvailabilitySlotById(id);
    }

    updates.push(`updated_at = NOW()`);

    const query = `
      UPDATE driver_availability
      SET ${updates.join(', ')}
      WHERE id = $1 AND driver_id = $2
      RETURNING id, driver_id, date::text as date, start_time::text as start_time, end_time::text as end_time,
                status, notes, created_at, updated_at
    `;
    const res = await pool.query(query, values);
    return res.rows[0] || null;
  }

  async deleteAvailabilitySlot(id: number, driverId: number): Promise<boolean> {
    const res = await pool.query(
      `DELETE FROM driver_availability
       WHERE id = $1 AND driver_id = $2
       RETURNING id`,
      [id, driverId],
    );
    return (res.rowCount ?? 0) > 0;
  }

  /**
   * Returns all active/pending drivers joined with user info and their KYC address.
   *
   * Proximity sort tiers (lower = closer to pickup):
   *   0 — exact pincode match
   *   1 — same district
   *   2 — same state
   *   3 — anywhere else
   *
   * Steps:
   *  1. Extract driver pincode from address JSONB
   *  2. Look up driver pincodes in postal_pincode_cache to get state+district
   *  3. Look up pickup pincode in postal_pincode_cache (passed from the order address)
   *  4. Score and sort
   */
  async findAllAssignable(
    pickupPincode?: string,
    pickupDistrict?: string,
    pickupState?: string,
    scheduledDate?: string,
    scheduledTime?: string,
  ): Promise<AssignableDriverRow[]> {
    // Fetch all active/pending drivers with user info + address JSONB
    const driversRes = await pool.query<{
      id: number;
      user_id: number;
      status: string;
      license_number: string | null;
      name: string | null;
      phone: string | null;
      address: any;
    }>(`
      SELECT
        d.id,
        d.user_id,
        d.status,
        d.license_number,
        u.name,
        u.phone,
        d.address
      FROM drivers d
      INNER JOIN users u ON u.id = d.user_id
      WHERE d.status = 'active'
      ORDER BY d.id ASC
    `);

    const rawDrivers = driversRes.rows;
    if (!rawDrivers.length) return [];

    // Parse each driver's address JSONB or plain text string → extract pincode, district, state
    const parsed = rawDrivers.map(d => {
      let addr: Record<string, string> = {};
      if (d.address) {
        try {
          addr = typeof d.address === 'string' ? JSON.parse(d.address) : d.address;
        } catch {
          if (typeof d.address === 'string') {
            const raw = d.address;
            const pinMatch = raw.match(/\b\d{6}\b/);
            const pincode = pinMatch ? pinMatch[0] : '';
            const cleaned = raw.replace(/\b\d{6}\b/g, '').replace(/\bIndia\b/gi, '').trim();
            const parts = cleaned.split(',').map(s => s.trim()).filter(Boolean);
            const state = parts.length > 0 ? parts[parts.length - 1] : '';
            const district = parts.length > 1 ? parts[parts.length - 2] : (parts[0] ?? '');
            addr = { pincode, state, district, city: district };
          }
        }
      }
      return {
        id: d.id,
        user_id: d.user_id,
        status: d.status,
        license_number: d.license_number,
        name: d.name,
        phone: d.phone,
        pincode:  (addr.pincode  ?? '').trim(),
        district: (addr.district ?? addr.city ?? '').trim(),
        state:    (addr.state    ?? '').trim(),
        city:     (addr.district ?? addr.city ?? addr.town ?? addr.village ?? '').trim(),
      };
    });

    // If we have pincodes, enrich with postal_pincode_cache for drivers that lack district/state
    const driverPincodes = [...new Set(parsed.map(d => d.pincode).filter(p => p.length === 6))];
    let pincodeMap: Record<string, { state: string; district: string }> = {};

    if (driverPincodes.length) {
      try {
        const placeholders = driverPincodes.map((_, i) => `$${i + 1}`).join(', ');
        const cacheRes = await pool.query<{ pincode: string; state: string; district: string }>(
          `SELECT pincode, state, district FROM postal_pincode_cache WHERE pincode IN (${placeholders})`,
          driverPincodes,
        );
        for (const row of cacheRes.rows) {
          pincodeMap[row.pincode] = { state: row.state, district: row.district };
        }
      } catch { /* cache table may not exist yet */ }
    }

    // Resolve pickup location from postal_pincode_cache
    let resolvedPickupDistrict = pickupDistrict ?? '';
    let resolvedPickupState    = pickupState    ?? '';

    if (pickupPincode && pickupPincode.length === 6) {
      if (!resolvedPickupDistrict || !resolvedPickupState) {
        try {
          const pr = await pool.query<{ state: string; district: string }>(
            `SELECT state, district FROM postal_pincode_cache WHERE pincode = $1 LIMIT 1`,
            [pickupPincode],
          );
          if (pr.rows[0]) {
            resolvedPickupDistrict = resolvedPickupDistrict || pr.rows[0].district;
            resolvedPickupState    = resolvedPickupState    || pr.rows[0].state;
          }
        } catch { /* ignore */ }
      }
    }

    // If scheduledDate is provided, enrich with real-time availability and trip conflicts
    let availabilityMap: Record<number, { status: string; conflictTrip?: string; shiftWindow?: string }> = {};
    if (scheduledDate) {
      try {
        const availRes = await pool.query<{ driver_id: number; status: string; start_time: string; end_time: string }>(
          `SELECT driver_id, status, start_time::text, end_time::text FROM driver_availability WHERE date = $1::date`,
          [scheduledDate]
        );
        const tripsRes = await pool.query<{
          driver_id: number;
          trip_number: string;
          start_time: string | null;
          end_time: string | null;
          estimated_duration_minutes: number | null;
          order_scheduled_at: string | null;
          order_requested_time: string | null;
          order_duration: number | null;
        }>(
          `SELECT t.driver_id, t.trip_number,
                  t.start_time::text as start_time,
                  t.end_time::text as end_time,
                  t.estimated_duration_minutes,
                  o.scheduled_at::text as order_scheduled_at,
                  o.requested_time::text as order_requested_time,
                  o.estimated_duration_minutes as order_duration
             FROM trips t
             LEFT JOIN orders o ON t.order_id = o.id
            WHERE t.driver_id IS NOT NULL
              AND t.status IN ('assigned', 'ongoing')
              AND (
                (o.scheduled_at IS NOT NULL AND o.scheduled_at::date = $1::date)
                OR (o.scheduled_at IS NULL AND o.requested_date = $1::date)
                OR (t.start_time IS NOT NULL AND t.start_time::date = $1::date)
              )`,
          [scheduledDate]
        );

        const parseTimeToMinutes = (tStr?: string | null): number | null => {
          if (!tStr) return null;
          const match = tStr.match(/(\d{2}):(\d{2})/);
          if (!match) return null;
          const hours = parseInt(match[1], 10);
          const minutes = parseInt(match[2], 10);
          if (isNaN(hours) || isNaN(minutes)) return null;
          return hours * 60 + minutes;
        };

        const reqStartMin = parseTimeToMinutes(scheduledTime);
        const reqEndMin = reqStartMin !== null ? reqStartMin + 60 : null;

        const conflictingTripByDriver: Record<number, string> = {};
        for (const tr of tripsRes.rows) {
          if (conflictingTripByDriver[tr.driver_id]) continue;

          if (reqStartMin !== null && reqEndMin !== null) {
            const tripStartMin = parseTimeToMinutes(tr.order_requested_time || tr.order_scheduled_at || tr.start_time);
            if (tripStartMin !== null) {
              const duration = tr.estimated_duration_minutes || tr.order_duration || 60;
              const tripEndMin = tr.end_time ? (parseTimeToMinutes(tr.end_time) ?? (tripStartMin + duration)) : (tripStartMin + duration);
              // Overlap condition: NOT (new_trip_end <= existing_trip_start OR new_trip_start >= existing_trip_end)
              if (!(reqEndMin <= tripStartMin || reqStartMin >= tripEndMin)) {
                conflictingTripByDriver[tr.driver_id] = tr.trip_number;
              }
            } else {
              conflictingTripByDriver[tr.driver_id] = tr.trip_number;
            }
          } else {
            conflictingTripByDriver[tr.driver_id] = tr.trip_number;
          }
        }

        const slotByDriver: Record<number, { status: string; start_time: string; end_time: string }> = {};
        for (const av of availRes.rows) {
          slotByDriver[av.driver_id] = av;
        }

        for (const d of parsed) {
          const tripConf = conflictingTripByDriver[d.id];
          const slot = slotByDriver[d.id];
          if (tripConf) {
            availabilityMap[d.id] = { status: 'booked', conflictTrip: tripConf };
          } else if (slot) {
            if (slot.status === 'leave') {
              availabilityMap[d.id] = { status: 'leave' };
            } else if (slot.status === 'unavailable') {
              availabilityMap[d.id] = { status: 'unavailable' };
            } else if (slot.status === 'available') {
              const startFormatted = slot.start_time.slice(0, 5);
              const endFormatted = slot.end_time.slice(0, 5);
              if (scheduledTime) {
                const reqTimeFormatted = scheduledTime.slice(0, 5);
                if (reqTimeFormatted < startFormatted || reqTimeFormatted > endFormatted) {
                  // Trip is outside driver's working hours
                  availabilityMap[d.id] = { status: 'off_duty', shiftWindow: `${startFormatted} – ${endFormatted}` };
                } else {
                  // Trip falls squarely inside working hours
                  availabilityMap[d.id] = { status: 'available', shiftWindow: `${startFormatted} – ${endFormatted}` };
                }
              } else {
                availabilityMap[d.id] = { status: 'available', shiftWindow: `${startFormatted} – ${endFormatted}` };
              }
            }
          } else {
            availabilityMap[d.id] = { status: 'off_duty' };
          }
        }
      } catch (err) {
        console.error('Failed to query availability in findAllAssignable:', err);
      }
    }

    // Score each driver
    const scored: (AssignableDriverRow & { _proximityScore: number; _availScore: number })[] = parsed.map(d => {
      const cached = pincodeMap[d.pincode];
      const dDistrict = (cached?.district ?? d.district).toLowerCase().trim();
      const dState    = (cached?.state    ?? d.state).toLowerCase().trim();
      const pDistrict = resolvedPickupDistrict.toLowerCase().trim();
      const pState    = resolvedPickupState.toLowerCase().trim();

      let proximityScore = 3;
      if (pickupPincode && d.pincode && d.pincode === pickupPincode) {
        proximityScore = 0;
      } else if (pDistrict && dDistrict && (dDistrict.includes(pDistrict) || pDistrict.includes(dDistrict))) {
        proximityScore = 1;
      } else if (pState && dState && (dState.includes(pState) || pState.includes(dState))) {
        proximityScore = 2;
      }

      const avail = availabilityMap[d.id];
      // Available = 0, Off Duty = 1, Booked / Leave / Unavailable = 2
      const availScore = avail?.status === 'available' ? 0 : avail?.status === 'off_duty' ? 1 : 2;

      return {
        id:                  d.id,
        user_id:             d.user_id,
        status:              d.status,
        license_number:      d.license_number,
        name:                d.name,
        phone:               d.phone,
        city:                d.city || (cached?.district ?? null) || null,
        district:            (cached?.district ?? d.district) || null,
        state:               (cached?.state    ?? d.state)    || null,
        pincode:             d.pincode || null,
        proximity_score:     proximityScore,
        availability_status: avail?.status || 'available',
        conflict_trip:       avail?.conflictTrip || null,
        shift_window:        avail?.shiftWindow || null,
        _proximityScore:     proximityScore,
        _availScore:         availScore,
      };
    });

    // Sort by: Availability first, then Proximity (Same area -> District -> State), then Name
    scored.sort((a, b) =>
      a._availScore !== b._availScore
        ? a._availScore - b._availScore
        : a._proximityScore !== b._proximityScore
        ? a._proximityScore - b._proximityScore
        : (a.name ?? '').localeCompare(b.name ?? ''),
    );

    return scored.map(({ _proximityScore, _availScore, ...rest }) => rest);
  }

  /**
   * Admin: Get daily roster of all drivers combining availability slots & booked trips.
   */
  async getRosterByDate(date: string, district?: string, search?: string): Promise<DriverRosterItem[]> {
    // 1. Fetch all drivers with users
    const driversRes = await pool.query<{
      id: number;
      user_id: number;
      status: string;
      license_number: string | null;
      name: string | null;
      phone: string | null;
      address: any;
    }>(`
      SELECT d.id, d.user_id, d.status, d.license_number, u.name, u.phone, d.address
        FROM drivers d
        JOIN users u ON d.user_id = u.id
       WHERE d.status IN ('active', 'pending')
       ORDER BY u.name ASC
    `);

    // 2. Fetch driver availability slots for target date
    const slotsRes = await pool.query<{
      id: number;
      driver_id: number;
      date: string;
      start_time: string;
      end_time: string;
      status: string;
      notes: string | null;
    }>(`
      SELECT id, driver_id, date::text as date, start_time::text as start_time, end_time::text as end_time,
             status, notes
        FROM driver_availability
       WHERE date = $1::date
    `, [date]);

    // 3. Fetch scheduled/active trips for target date
    const tripsRes = await pool.query<{
      id: number;
      trip_number: string;
      driver_id: number;
      trip_status: string;
      start_time: string | null;
      end_time: string | null;
      estimated_duration_minutes: number | null;
      order_number: string | null;
      pickup_location: string | null;
      drop_location: string | null;
      scheduled_at: string | null;
      requested_time: string | null;
    }>(`
      SELECT t.id, t.trip_number, t.driver_id, t.status AS trip_status,
             t.start_time::text as start_time, t.end_time::text as end_time,
             t.estimated_duration_minutes,
             o.order_number, o.pickup_location, o.drop_location,
             o.scheduled_at::text as scheduled_at, o.requested_time::text as requested_time
        FROM trips t
        LEFT JOIN orders o ON t.order_id = o.id
       WHERE t.driver_id IS NOT NULL
         AND t.status IN ('assigned', 'ongoing')
         AND (
           (o.scheduled_at IS NOT NULL AND o.scheduled_at::date = $1::date)
           OR (o.scheduled_at IS NULL AND o.requested_date = $1::date)
           OR (t.start_time IS NOT NULL AND t.start_time::date = $1::date)
         )
    `, [date]);

    // Group slots by driver_id
    const slotsByDriver: Record<number, typeof slotsRes.rows> = {};
    for (const s of slotsRes.rows) {
      if (!slotsByDriver[s.driver_id]) slotsByDriver[s.driver_id] = [];
      slotsByDriver[s.driver_id].push(s);
    }

    // Group trips by driver_id
    const tripsByDriver: Record<number, typeof tripsRes.rows> = {};
    for (const t of tripsRes.rows) {
      if (!tripsByDriver[t.driver_id]) tripsByDriver[t.driver_id] = [];
      tripsByDriver[t.driver_id].push(t);
    }

    const roster: DriverRosterItem[] = [];

    for (const d of driversRes.rows) {
      let addr: Record<string, string> = {};
      if (d.address) {
        try {
          addr = typeof d.address === 'string' ? JSON.parse(d.address) : d.address;
        } catch {
          if (typeof d.address === 'string') {
            const raw = d.address;
            const pinMatch = raw.match(/\b\d{6}\b/);
            const pincode = pinMatch ? pinMatch[0] : '';
            const cleaned = raw.replace(/\b\d{6}\b/g, '').replace(/\bIndia\b/gi, '').trim();
            const parts = cleaned.split(',').map(s => s.trim()).filter(Boolean);
            const state = parts.length > 0 ? parts[parts.length - 1] : '';
            const dist = parts.length > 1 ? parts[parts.length - 2] : (parts[0] ?? '');
            addr = { pincode, state, district: dist, city: dist };
          }
        }
      }

      const driverDistrict = (addr.district ?? addr.city ?? '').trim();

      // Filter by district if requested
      if (district && district.trim() !== '' && district !== 'all') {
        if (!driverDistrict.toLowerCase().includes(district.toLowerCase().trim())) {
          continue;
        }
      }

      // Filter by search query if requested
      if (search && search.trim() !== '') {
        const q = search.toLowerCase().trim();
        const matchesName = (d.name || '').toLowerCase().includes(q);
        const matchesPhone = (d.phone || '').includes(q);
        const matchesLicense = (d.license_number || '').toLowerCase().includes(q);
        const matchesDist = driverDistrict.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesLicense && !matchesDist) {
          continue;
        }
      }

      const dSlots = slotsByDriver[d.id] || [];
      const dTrips = tripsByDriver[d.id] || [];

      let effectiveStatus: DriverRosterItem['effective_status'] = 'off_duty';
      let statusLabel = 'Off Duty';
      let statusSummary = 'No shift scheduled';

      // 1. If assigned/ongoing trip exists on this day -> BOOKED
      if (dTrips.length > 0) {
        effectiveStatus = 'booked';
        statusLabel = 'Booked';
        const tripNum = dTrips[0].trip_number || `TRP-${dTrips[0].id}`;
        const timeStr = dTrips[0].requested_time ? dTrips[0].requested_time.slice(0, 5) : '';
        statusSummary = timeStr ? `Trip scheduled · ${timeStr} (${tripNum})` : `Trip scheduled (${tripNum})`;
      }
      // 2. Else check for leave
      else if (dSlots.some(s => s.status === 'leave')) {
        effectiveStatus = 'leave';
        statusLabel = 'On Leave';
        statusSummary = 'Leave scheduled for the day';
      }
      // 3. Else check for unavailable
      else if (dSlots.some(s => s.status === 'unavailable')) {
        effectiveStatus = 'unavailable';
        statusLabel = 'Unavailable';
        statusSummary = 'Marked unavailable';
      }
      // 4. Else check for available shift
      else if (dSlots.some(s => s.status === 'available')) {
        effectiveStatus = 'available';
        statusLabel = 'Available';
        const avSlot = dSlots.find(s => s.status === 'available')!;
        const startH = avSlot.start_time.slice(0, 5);
        const endH = avSlot.end_time.slice(0, 5);
        statusSummary = `Available · ${startH} – ${endH}`;
      }

      const primaryShift = dSlots[0] || null;

      roster.push({
        driver_id:        d.id,
        user_id:          d.user_id,
        name:             d.name || `Driver #${d.id}`,
        phone:            d.phone || '',
        license_number:   d.license_number || null,
        city:             addr.city || null,
        district:         driverDistrict || null,
        state:            addr.state || null,
        pincode:          addr.pincode || null,
        driver_status:    d.status,
        effective_status: effectiveStatus,
        status_label:     statusLabel,
        status_summary:   statusSummary,
        shift:            primaryShift
          ? {
              id:         primaryShift.id,
              start_time: primaryShift.start_time.slice(0, 5),
              end_time:   primaryShift.end_time.slice(0, 5),
              status:     primaryShift.status,
              notes:      primaryShift.notes,
            }
          : null,
        trips: dTrips.map(t => ({
          id:                         t.id,
          trip_number:                t.trip_number,
          order_number:               t.order_number,
          pickup_location:            t.pickup_location,
          drop_location:              t.drop_location,
          scheduled_at:               t.scheduled_at,
          requested_time:             t.requested_time ? t.requested_time.slice(0, 5) : null,
          estimated_duration_minutes: t.estimated_duration_minutes,
          trip_status:                t.trip_status,
        })),
      });
    }

    return roster;
  }

  /**
   * Admin: Get monthly calendar of availability slots and trips for an individual driver.
   */
  async getDriverMonthlyCalendar(driverId: number, year: number, month: number): Promise<DriverCalendarMonth> {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    // 1. Fetch driver profile
    const driverRes = await pool.query<{
      id: number;
      user_id: number;
      license_number: string | null;
      name: string | null;
      phone: string | null;
      status: string;
      address: any;
    }>(`
      SELECT d.id, d.user_id, d.status, d.license_number, u.name, u.phone, d.address
        FROM drivers d
        JOIN users u ON d.user_id = u.id
       WHERE d.id = $1
    `, [driverId]);

    const driver = driverRes.rows[0];
    if (!driver) {
      throw new Error('Driver not found');
    }

    // 2. Fetch all slots in month
    const slotsRes = await pool.query<{
      id: number;
      driver_id: number;
      date: string;
      start_time: string;
      end_time: string;
      status: string;
      notes: string | null;
    }>(`
      SELECT id, driver_id, date::text as date, start_time::text as start_time, end_time::text as end_time,
             status, notes
        FROM driver_availability
       WHERE driver_id = $1
         AND date >= $2::date AND date <= $3::date
       ORDER BY date ASC, start_time ASC
    `, [driverId, startDate, endDate]);

    // 3. Fetch all trips in month for this driver
    const tripsRes = await pool.query<{
      id: number;
      trip_number: string;
      trip_status: string;
      start_time: string | null;
      end_time: string | null;
      estimated_duration_minutes: number | null;
      order_number: string | null;
      pickup_location: string | null;
      drop_location: string | null;
      scheduled_at: string | null;
      requested_date: string | null;
      requested_time: string | null;
    }>(`
      SELECT t.id, t.trip_number, t.status AS trip_status,
             t.start_time::text as start_time, t.end_time::text as end_time,
             t.estimated_duration_minutes,
             o.order_number, o.pickup_location, o.drop_location,
             o.scheduled_at::text as scheduled_at,
             o.requested_date::text as requested_date,
             o.requested_time::text as requested_time
        FROM trips t
        LEFT JOIN orders o ON t.order_id = o.id
       WHERE t.driver_id = $1
         AND t.status IN ('assigned', 'ongoing', 'closed', 'completed')
         AND (
           (o.scheduled_at IS NOT NULL AND o.scheduled_at::date >= $2::date AND o.scheduled_at::date <= $3::date)
           OR (o.scheduled_at IS NULL AND o.requested_date >= $2::date AND o.requested_date <= $3::date)
           OR (t.start_time IS NOT NULL AND t.start_time::date >= $2::date AND t.start_time::date <= $3::date)
         )
       ORDER BY t.id DESC
    `, [driverId, startDate, endDate]);

    // Map by day date
    const days: Record<string, DriverCalendarDay> = {};

    for (let dayNum = 1; dayNum <= lastDay; dayNum++) {
      const dStr = `${year}-${String(month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      days[dStr] = {
        date:             dStr,
        day_number:       dayNum,
        effective_status: 'off_duty',
        status_label:     'Off Duty',
        slots:            [],
        trips:            [],
      };
    }

    for (const slot of slotsRes.rows) {
      if (days[slot.date]) {
        days[slot.date].slots.push({
          id:         slot.id,
          start_time: slot.start_time.slice(0, 5),
          end_time:   slot.end_time.slice(0, 5),
          status:     slot.status,
          notes:      slot.notes,
        });
      }
    }

    for (const tr of tripsRes.rows) {
      const tripDate = tr.scheduled_at ? tr.scheduled_at.slice(0, 10) : (tr.requested_date || tr.start_time?.slice(0, 10));
      if (tripDate && days[tripDate]) {
        days[tripDate].trips.push({
          id:                         tr.id,
          trip_number:                tr.trip_number,
          order_number:               tr.order_number,
          pickup_location:            tr.pickup_location,
          drop_location:              tr.drop_location,
          scheduled_at:               tr.scheduled_at,
          requested_time:             tr.requested_time ? tr.requested_time.slice(0, 5) : null,
          estimated_duration_minutes: tr.estimated_duration_minutes,
          trip_status:                tr.trip_status,
        });
      }
    }

    // Compute effective_status per day
    for (const dStr of Object.keys(days)) {
      const day = days[dStr];
      if (day.trips.length > 0) {
        day.effective_status = 'booked';
        day.status_label = 'Booked';
      } else if (day.slots.some(s => s.status === 'leave')) {
        day.effective_status = 'leave';
        day.status_label = 'On Leave';
      } else if (day.slots.some(s => s.status === 'unavailable')) {
        day.effective_status = 'unavailable';
        day.status_label = 'Unavailable';
      } else if (day.slots.some(s => s.status === 'available')) {
        day.effective_status = 'available';
        day.status_label = 'Available';
      }
    }

    return {
      driver: {
        id:             driver.id,
        user_id:        driver.user_id,
        name:           driver.name || `Driver #${driver.id}`,
        phone:          driver.phone || '',
        license_number: driver.license_number,
        status:         driver.status,
      },
      year,
      month,
      days: Object.values(days),
    };
  }
}

export interface AssignableDriverRow {
  id: number;
  user_id: number;
  status: string;
  license_number?: string | null;
  name?: string | null;
  phone?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  proximity_score?: number;   // 0=exact, 1=district, 2=state, 3=other
  availability_status?: string; // 'available' | 'booked' | 'leave' | 'unavailable' | 'off_duty'
  conflict_trip?: string | null;
  shift_window?: string | null;
}

export interface DriverRosterItem {
  driver_id: number;
  user_id: number;
  name: string;
  phone: string;
  license_number: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  driver_status: string;
  effective_status: 'available' | 'booked' | 'leave' | 'unavailable' | 'off_duty';
  status_label: string;
  status_summary: string;
  shift?: {
    id: number | string;
    start_time: string;
    end_time: string;
    status: string;
    notes?: string | null;
  } | null;
  trips: Array<{
    id: number | string;
    trip_number: string;
    order_number: string | null;
    pickup_location: string | null;
    drop_location: string | null;
    scheduled_at: string | null;
    requested_time: string | null;
    estimated_duration_minutes: number | null;
    trip_status: string;
  }>;
}

export interface DriverCalendarDay {
  date: string;
  day_number: number;
  effective_status: 'available' | 'booked' | 'leave' | 'unavailable' | 'off_duty';
  status_label: string;
  slots: Array<{
    id: number | string;
    start_time: string;
    end_time: string;
    status: string;
    notes?: string | null;
  }>;
  trips: Array<{
    id: number | string;
    trip_number: string;
    order_number: string | null;
    pickup_location: string | null;
    drop_location: string | null;
    scheduled_at: string | null;
    requested_time: string | null;
    estimated_duration_minutes: number | null;
    trip_status: string;
  }>;
}

export interface DriverCalendarMonth {
  driver: {
    id: number;
    user_id: number;
    name: string;
    phone: string;
    license_number: string | null;
    status: string;
  };
  year: number;
  month: number;
  days: DriverCalendarDay[];
}


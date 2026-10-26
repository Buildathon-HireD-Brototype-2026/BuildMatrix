import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';
import { pool } from '../../../shared/database/pool';
import { Trip } from '../model/trips.model';
import { generateReferenceCode } from '../../../shared/utils/reference-code.util';
import { OtpUtil } from '../../../shared/utils/otp.util';

@Injectable()
export class TripsRepository {
  async findAll(status?: string): Promise<Trip[]> {
    let query = `SELECT t.*,
              o.order_number,
              o.pickup_location,
              o.drop_location,
              o.scheduled_at,
              o.requested_date,
              o.requested_time,
              o.vehicle_type,
              o.passenger_count,
              o.contact_person,
              o.contact_phone,
              o.receiver_phone,
              o.notes AS order_notes,
              c.id AS company_id,
              COALESCE(t.company_name, c.name) AS company_name,
              COALESCE(t.company_phone, c.phone) AS company_phone,
              COALESCE(t.company_email, c.email) AS company_email,
              COALESCE(t.company_address, c.address) AS company_address
         FROM trips t
         LEFT JOIN orders o ON t.order_id = o.id
         LEFT JOIN companies c ON o.company_id = c.id`;
    const params: any[] = [];
    if (status && status !== 'all') {
      query += ` WHERE t.status = $1`;
      params.push(status);
    }
    query += ` ORDER BY t.id DESC`;

    const res = await pool.query<Trip>(query, params);
    return res.rows;
  }

  async findByCompanyId(companyId: number): Promise<Trip[]> {
    const res = await pool.query<Trip>(
      `SELECT t.*,
              COALESCE(t.driver_name, u.name) AS driver_name,
              o.order_number,
              o.pickup_location,
              o.drop_location,
              o.scheduled_at,
              o.requested_date,
              o.requested_time,
              o.vehicle_type,
              o.passenger_count,
              o.contact_person,
              o.contact_phone,
              o.receiver_phone,
              o.notes AS order_notes,
              c.id AS company_id,
              COALESCE(t.company_name, c.name) AS company_name,
              COALESCE(t.company_phone, c.phone) AS company_phone,
              COALESCE(t.company_email, c.email) AS company_email,
              COALESCE(t.company_address, c.address) AS company_address
         FROM trips t
         JOIN orders o ON t.order_id = o.id
         JOIN companies c ON o.company_id = c.id
         LEFT JOIN drivers d ON t.driver_id = d.id
         LEFT JOIN users u ON d.user_id = u.id
        WHERE o.company_id = $1
        ORDER BY t.id DESC`,
      [companyId]
    );
    return res.rows;
  }

  async findById(idOrNumber: number | string): Promise<Trip | null> {
    const isNum = !isNaN(Number(idOrNumber));
    const where = isNum ? '(t.id::text = $1 OR t.trip_number = $1)' : 't.trip_number = $1';
    const res = await pool.query<Trip>(
      `SELECT t.*,
              COALESCE(t.driver_name, u.name) AS driver_name,
              o.order_number,
              o.pickup_location,
              o.drop_location,
              o.scheduled_at,
              o.requested_date,
              o.requested_time,
              o.vehicle_type,
              o.passenger_count,
              o.contact_person,
              o.contact_phone,
              o.receiver_phone,
              o.notes AS order_notes,
              c.id AS company_id,
              COALESCE(t.company_name, c.name) AS company_name,
              COALESCE(t.company_phone, c.phone) AS company_phone,
              COALESCE(t.company_email, c.email) AS company_email,
              COALESCE(t.company_address, c.address) AS company_address
         FROM trips t
         LEFT JOIN orders o ON t.order_id = o.id
         LEFT JOIN companies c ON o.company_id = c.id
         LEFT JOIN drivers d ON t.driver_id = d.id
         LEFT JOIN users u ON d.user_id = u.id
        WHERE ${where}`,
      [String(idOrNumber)]
    );
    const trip = res.rows[0];
    if (!trip) return null;

    try {
      const expRes = await pool.query(
        `SELECT id, trip_id, expense_type, amount, description, receipt_url, created_at
           FROM trip_expenses
          WHERE trip_id = $1
          ORDER BY id ASC`,
        [trip.id]
      );
      trip.expenses = expRes.rows || [];
    } catch {
      trip.expenses = [];
    }

    return trip;
  }

  async findByOrderId(orderId: number): Promise<Trip | null> {
    const res = await pool.query<Trip>('SELECT * FROM trips WHERE order_id = $1 ORDER BY id DESC LIMIT 1', [orderId]);
    return res.rows[0] || null;
  }

  /**
   * Helper to retrieve and format driver snapshot metadata at time of assignment.
   */
  async getDriverSnapshot(driverId: number): Promise<{
    name: string;
    phone: string;
    email?: string;
    license_number?: string;
    license_expiry?: string | Date | null;
    address: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
    snapshot: Record<string, any>;
  } | null> {
    const res = await pool.query(
      `SELECT d.id AS driver_id,
              d.license_number,
              d.license_expiry,
              d.license_types,
              d.address,
              d.status AS driver_status,
              u.name AS driver_name,
              u.phone AS driver_phone,
              u.email AS driver_email
         FROM drivers d
         JOIN users u ON d.user_id = u.id
        WHERE d.id = $1`,
      [driverId],
    );
    const row = res.rows[0];
    if (!row) return null;

    let formattedAddress = '';
    let city = '';
    let district = '';
    let state = '';
    let pincode = '';

    if (row.address) {
      try {
        const parsed = typeof row.address === 'string' && row.address.trim().startsWith('{')
          ? JSON.parse(row.address)
          : row.address;
        if (parsed && typeof parsed === 'object') {
          formattedAddress = parsed.formatted || [parsed.city, parsed.district, parsed.state, parsed.pincode].filter(Boolean).join(', ');
          city = parsed.city || '';
          district = parsed.district || '';
          state = parsed.state || '';
          pincode = parsed.pincode || '';
        } else {
          formattedAddress = String(row.address);
        }
      } catch {
        formattedAddress = String(row.address);
      }
    }

    const snapshot = {
      driver_id: row.driver_id,
      name: row.driver_name,
      phone: row.driver_phone,
      email: row.driver_email,
      license_number: row.license_number,
      license_expiry: row.license_expiry,
      license_types: row.license_types,
      address: formattedAddress,
      city,
      district,
      state,
      pincode,
      assigned_at: new Date().toISOString(),
    };

    return {
      name: row.driver_name,
      phone: row.driver_phone,
      email: row.driver_email,
      license_number: row.license_number,
      license_expiry: row.license_expiry,
      address: formattedAddress,
      city,
      district,
      state,
      pincode,
      snapshot,
    };
  }

  /**
   * Helper to retrieve and format company snapshot and revenue share metadata for an order at trip creation.
   */
  async getCompanySnapshotForOrder(orderId: number, tripAmount?: number): Promise<{
    company_id: number;
    name: string;
    contact_name?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    driver_share_percent: number;
    company_share_percent: number;
    driver_share_amount: number;
    company_share_amount: number;
    snapshot: Record<string, any>;
  } | null> {
    const res = await pool.query(
      `SELECT c.id AS company_id,
              c.name,
              c.contact_name,
              c.email,
              c.phone,
              c.address,
              COALESCE(c.driver_share_percent, 30.00) AS driver_share_percent,
              COALESCE(c.platform_share_percent, c.company_share_percent, 70.00) AS platform_share_percent,
              COALESCE(c.company_share_percent, c.platform_share_percent, 70.00) AS company_share_percent
         FROM orders o
         JOIN companies c ON o.company_id = c.id
        WHERE o.id = $1`,
      [orderId]
    );
    const row = res.rows[0];
    if (!row) return null;

    const totalFare = Number(tripAmount) || 0;
    const driverPercent = Number(row.driver_share_percent) || 30;
    const companyPercent = Number(row.company_share_percent) || (100 - driverPercent);

    const driverShare = Math.round((totalFare * driverPercent) / 100 * 100) / 100;
    const companyShare = Math.round((totalFare - driverShare) * 100) / 100;

    const snapshot = {
      company_id: row.company_id,
      name: row.name,
      contact_name: row.contact_name,
      email: row.email,
      phone: row.phone,
      address: row.address,
      driver_share_percent: driverPercent,
      company_share_percent: companyPercent,
      total_trip_amount: totalFare,
      driver_share_amount: driverShare,
      company_share_amount: companyShare,
      snapshot_at: new Date().toISOString(),
    };

    return {
      company_id: row.company_id,
      name: row.name,
      contact_name: row.contact_name,
      email: row.email,
      phone: row.phone,
      address: row.address,
      driver_share_percent: driverPercent,
      company_share_percent: companyPercent,
      driver_share_amount: driverShare,
      company_share_amount: companyShare,
      snapshot,
    };
  }

  async findByOrderIdWithDriver(orderIdOrNumber: number | string): Promise<(Trip & {
    driver_name?: string | null;
    driver_phone?: string | null;
    driver_license?: string | null;
    driver_license_number?: string | null;
    driver_license_expiry?: Date | string | null;
    driver_address?: string | null;
    driver_city?: string | null;
    driver_state?: string | null;
    driver_pincode?: string | null;
    driver_status?: string | null;
  }) | null> {
    const isNum = !isNaN(Number(orderIdOrNumber));
    const where = isNum
      ? '(t.order_id::text = $1 OR o.order_number = $1)'
      : 'o.order_number = $1';
    const res = await pool.query(
      `SELECT t.*,
              COALESCE(t.driver_name, u.name) AS driver_name,
              COALESCE(t.driver_phone, u.phone) AS driver_phone,
              COALESCE(t.driver_license_number, d.license_number) AS driver_license,
              COALESCE(t.driver_license_number, d.license_number) AS driver_license_number,
              COALESCE(t.driver_license_expiry, d.license_expiry) AS driver_license_expiry,
              COALESCE(t.driver_address, d.address) AS driver_address,
              d.status AS driver_status
         FROM trips t
         LEFT JOIN orders o  ON t.order_id   = o.id
         LEFT JOIN drivers d ON t.driver_id = d.id
         LEFT JOIN users u   ON d.user_id   = u.id
        WHERE ${where}
        ORDER BY t.id DESC
        LIMIT 1`,
      [String(orderIdOrNumber)],
    );
    const row = res.rows[0];
    if (!row) return null;

    // Parse city / state / pincode safely from snapshot or address
    let city = '';
    let state = '';
    let pincode = '';
    let formattedAddress = '';

    const rawAddress = row.driver_address || (row.driver_snapshot && typeof row.driver_snapshot === 'object' ? row.driver_snapshot.address : null) || '';
    if (rawAddress) {
      try {
        const parsed = typeof rawAddress === 'string' && rawAddress.trim().startsWith('{')
          ? JSON.parse(rawAddress)
          : (typeof rawAddress === 'object' ? rawAddress : null);
        if (parsed && typeof parsed === 'object') {
          city = parsed.city || '';
          state = parsed.state || '';
          pincode = parsed.pincode || '';
          formattedAddress = parsed.formatted || [parsed.city, parsed.district, parsed.state, parsed.pincode].filter(Boolean).join(', ');
        } else {
          formattedAddress = String(rawAddress);
        }
      } catch {
        formattedAddress = String(rawAddress);
      }
    }

    if (!city && row.driver_snapshot && typeof row.driver_snapshot === 'object') {
      city = row.driver_snapshot.city || '';
      state = row.driver_snapshot.state || '';
      pincode = row.driver_snapshot.pincode || '';
    }

    return {
      ...row,
      driver_city: city || null,
      driver_state: state || null,
      driver_pincode: pincode || null,
      driver_address: formattedAddress || null,
    };
  }

  /**
   * Resolves whether an ID is a users.id or a drivers.id, returning the actual drivers.id.
   */
  async resolveDriverId(userIdOrDriverId: number): Promise<number | null> {
    if (!userIdOrDriverId) return null;
    const num = Number(userIdOrDriverId);
    if (isNaN(num)) return null;

    // 1. Check if it matches a user_id in the drivers table
    const byUserId = await pool.query('SELECT id FROM drivers WHERE user_id = $1', [num]);
    if (byUserId.rows.length > 0) {
      return Number(byUserId.rows[0].id);
    }
    // 2. Check if it is already a drivers.id
    const byDriverId = await pool.query('SELECT id FROM drivers WHERE id = $1', [num]);
    if (byDriverId.rows.length > 0) {
      return Number(byDriverId.rows[0].id);
    }
    return null;
  }

  async findByDriverId(driverId: number): Promise<Trip[]> {
    const res = await pool.query<Trip>(
      `SELECT t.*,
              o.order_number,
              o.pickup_location,
              o.drop_location,
              o.scheduled_at,
              o.requested_date,
              o.requested_time,
              o.vehicle_type,
              o.passenger_count,
              o.contact_person,
              o.contact_phone,
              o.receiver_phone,
              o.notes AS order_notes,
              c.id AS company_id,
              COALESCE(t.company_name, c.name) AS company_name,
              COALESCE(t.company_phone, c.phone) AS company_phone,
              COALESCE(t.company_email, c.email) AS company_email,
              COALESCE(t.company_address, c.address) AS company_address
         FROM trips t
         LEFT JOIN orders o ON t.order_id = o.id
         LEFT JOIN companies c ON o.company_id = c.id
        WHERE t.driver_id = $1
        ORDER BY t.id DESC`,
      [driverId]
    );
    return res.rows;
  }

  async create(data: Partial<Trip>): Promise<Trip> {
    const initialStatus = data.driver_id ? 'assigned' : 'unassigned';

    let driverName = data.driver_name || null;
    let driverPhone = data.driver_phone || null;
    let driverLicense = data.driver_license_number || null;
    let driverExpiry = data.driver_license_expiry || null;
    let driverAddress = data.driver_address || null;
    let driverSnapshot = data.driver_snapshot || null;

    if (data.driver_id && (!driverName || !driverLicense)) {
      const snap = await this.getDriverSnapshot(data.driver_id);
      if (snap) {
        driverName = snap.name;
        driverPhone = snap.phone;
        driverLicense = snap.license_number || null;
        driverExpiry = snap.license_expiry || null;
        driverAddress = snap.address || null;
        driverSnapshot = snap.snapshot;
      }
    }

    let companyName = data.company_name || null;
    let companyPhone = data.company_phone || null;
    let companyEmail = data.company_email || null;
    let companyAddress = data.company_address || null;
    let driverSharePercent = data.driver_share_percent != null ? Number(data.driver_share_percent) : null;
    let companySharePercent = data.company_share_percent != null ? Number(data.company_share_percent) : null;
    let driverShareAmount = data.driver_share_amount != null ? Number(data.driver_share_amount) : null;
    let companyShareAmount = data.company_share_amount != null ? Number(data.company_share_amount) : null;
    let companySnapshot = data.company_snapshot || null;

    if (data.order_id && (!companyName || !companySnapshot || driverShareAmount == null)) {
      const cSnap = await this.getCompanySnapshotForOrder(data.order_id, data.trip_amount);
      if (cSnap) {
        if (!companyName) companyName = cSnap.name;
        if (!companyPhone) companyPhone = cSnap.phone || null;
        if (!companyEmail) companyEmail = cSnap.email || null;
        if (!companyAddress) companyAddress = cSnap.address || null;
        if (driverSharePercent == null) driverSharePercent = cSnap.driver_share_percent;
        if (companySharePercent == null) companySharePercent = cSnap.company_share_percent;
        if (driverShareAmount == null) driverShareAmount = cSnap.driver_share_amount;
        if (companyShareAmount == null) companyShareAmount = cSnap.company_share_amount;
        if (!companySnapshot) companySnapshot = cSnap.snapshot;
      }
    }

    if (driverSharePercent == null) driverSharePercent = 30.00;
    if (companySharePercent == null) companySharePercent = 70.00;
    if (driverShareAmount == null && data.trip_amount != null) {
      driverShareAmount = Math.round((Number(data.trip_amount) * driverSharePercent) / 100 * 100) / 100;
      companyShareAmount = Math.round((Number(data.trip_amount) - driverShareAmount) * 100) / 100;
    }

    const tripNumber = data.trip_number || generateReferenceCode('TRP');
    const closingOtp = data.closing_otp || OtpUtil.generateNumericOtp(6);
    const query = `
      INSERT INTO trips (
        trip_number,
        order_id,
        driver_id,
        notes,
        trip_amount,
        status,
        eta,
        estimated_duration_minutes,
        estimated_distance_km,
        driver_name,
        driver_phone,
        driver_license_number,
        driver_license_expiry,
        driver_address,
        driver_snapshot,
        company_name,
        company_phone,
        company_email,
        company_address,
        driver_share_percent,
        company_share_percent,
        driver_share_amount,
        company_share_amount,
        company_snapshot,
        closing_otp
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [
      tripNumber,
      data.order_id,
      data.driver_id || null,
      data.notes || null,
      data.trip_amount,
      data.status || initialStatus,
      data.eta || null,
      data.estimated_duration_minutes || null,
      data.estimated_distance_km || null,
      driverName,
      driverPhone,
      driverLicense,
      driverExpiry,
      driverAddress,
      driverSnapshot ? JSON.stringify(driverSnapshot) : null,
      companyName,
      companyPhone,
      companyEmail,
      companyAddress,
      driverSharePercent,
      companySharePercent,
      driverShareAmount,
      companyShareAmount,
      companySnapshot ? JSON.stringify(companySnapshot) : null,
      closingOtp,
    ]);

    const createdTrip = res.rows[0];
    if (createdTrip && closingOtp) {
      try {
        await pool.query(
          `INSERT INTO otps (trip_id, otp_code, purpose, status, attempts, expires_at)
           VALUES ($1, $2, 'trip_close', 'pending', 0, NOW() + INTERVAL '7 days')`,
          [createdTrip.id, closingOtp],
        );
      } catch {
        // non-blocking
      }
    }
    return createdTrip;
  }

  async assignDriver(id: number, driverId: number, notes?: string): Promise<Trip | null> {
    let driverName: string | null = null;
    let driverPhone: string | null = null;
    let driverLicense: string | null = null;
    let driverExpiry: string | Date | null = null;
    let driverAddress: string | null = null;
    let driverSnapshot: Record<string, any> | null = null;

    if (driverId) {
      const snap = await this.getDriverSnapshot(driverId);
      if (snap) {
        driverName = snap.name;
        driverPhone = snap.phone;
        driverLicense = snap.license_number || null;
        driverExpiry = snap.license_expiry || null;
        driverAddress = snap.address || null;
        driverSnapshot = snap.snapshot;
      }
    }

    const isNum = !isNaN(Number(id));
    const whereId = isNum ? '(id::text = $1 OR trip_number = $1)' : 'trip_number = $1';
    const fallbackOtp = OtpUtil.generateNumericOtp(6);

    const query = `
      UPDATE trips
      SET driver_id = $2,
          status = CASE WHEN status = 'unassigned' THEN 'assigned' ELSE status END,
          notes = COALESCE($3, notes),
          driver_name = COALESCE($4, driver_name),
          driver_phone = COALESCE($5, driver_phone),
          driver_license_number = COALESCE($6, driver_license_number),
          driver_license_expiry = COALESCE($7, driver_license_expiry),
          driver_address = COALESCE($8, driver_address),
          driver_snapshot = COALESCE($9::jsonb, driver_snapshot),
          closing_otp = COALESCE(closing_otp, $10),
          updated_at = NOW()
      WHERE ${whereId}
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [
      String(id),
      driverId,
      notes || null,
      driverName,
      driverPhone,
      driverLicense,
      driverExpiry,
      driverAddress,
      driverSnapshot ? JSON.stringify(driverSnapshot) : null,
      fallbackOtp,
    ]);

    const updatedTrip = res.rows[0];
    if (updatedTrip && updatedTrip.closing_otp) {
      try {
        await pool.query(
          `INSERT INTO otps (trip_id, otp_code, purpose, status, attempts, expires_at)
           VALUES ($1, $2, 'trip_close', 'pending', 0, NOW() + INTERVAL '7 days')`,
          [updatedTrip.id, updatedTrip.closing_otp],
        );
      } catch {
        // non-blocking
      }
    }
    return updatedTrip || null;
  }

  async updateTripAmount(id: number | string, amount: number, notes?: string): Promise<Trip | null> {
    const isNum = !isNaN(Number(id));
    const whereId = isNum ? '(id::text = $1 OR trip_number = $1)' : 'trip_number = $1';

    const existing = await this.findById(id);
    if (!existing) return null;

    const totalFare = Number(amount) || 0;
    const driverPercent = Number(existing.driver_share_percent) || 30.00;
    const companyPercent = Number(existing.company_share_percent ?? existing.platform_share_percent) || (100 - driverPercent);

    const driverShareAmount = Math.round((totalFare * driverPercent) / 100 * 100) / 100;
    const companyShareAmount = Math.round((totalFare - driverShareAmount) * 100) / 100;

    let updatedSnapshot = existing.company_snapshot;
    if (updatedSnapshot && typeof updatedSnapshot === 'object') {
      updatedSnapshot = {
        ...updatedSnapshot,
        total_trip_amount: totalFare,
        driver_share_amount: driverShareAmount,
        company_share_amount: companyShareAmount,
        platform_share_amount: companyShareAmount,
        updated_at: new Date().toISOString(),
      };
    }

    const query = `
      UPDATE trips
      SET trip_amount = $2,
          driver_share_amount = $3,
          company_share_amount = $4,
          platform_share_amount = $4,
          company_snapshot = COALESCE($5::jsonb, company_snapshot),
          notes = COALESCE($6, notes),
          updated_at = NOW()
      WHERE ${whereId}
      RETURNING *
    `;

    const res = await pool.query<Trip>(query, [
      String(id),
      totalFare,
      driverShareAmount,
      companyShareAmount,
      updatedSnapshot ? JSON.stringify(updatedSnapshot) : null,
      notes || null,
    ]);

    const updatedTrip = res.rows[0];
    return updatedTrip || null;
  }

  async updateTripEta(
    id: number | string,
    eta?: Date | string | null,
    durationMinutes?: number | null,
    notes?: string,
  ): Promise<Trip | null> {
    const isNum = !isNaN(Number(id));
    const whereId = isNum ? '(id::text = $1 OR trip_number = $1)' : 'trip_number = $1';

    const existing = await this.findById(id);
    if (!existing) return null;

    let updatedNotes = existing.notes;
    if (notes && notes.trim()) {
      updatedNotes = existing.notes
        ? `${existing.notes} | ETA override note: ${notes.trim()}`
        : notes.trim();
    }

    const query = `
      UPDATE trips
      SET eta = COALESCE($2, eta),
          estimated_duration_minutes = COALESCE($3, estimated_duration_minutes),
          notes = COALESCE($4, notes),
          updated_at = NOW()
      WHERE ${whereId}
      RETURNING id
    `;

    const res = await pool.query(query, [
      String(id),
      eta ? new Date(eta) : null,
      durationMinutes != null ? Number(durationMinutes) : null,
      notes && notes.trim() ? updatedNotes : null,
    ]);

    if (!res.rows[0]) return null;
    return this.findById(res.rows[0].id);
  }

  async startTrip(id: number | string, startSelfieUrl?: string): Promise<Trip | null> {
    const isNum = !isNaN(Number(id));
    const whereId = isNum ? '(id::text = $1 OR trip_number = $1)' : 'trip_number = $1';
    const query = `
      UPDATE trips
      SET status = 'ongoing',
          start_time = NOW(),
          start_selfie_url = COALESCE($2, start_selfie_url),
          updated_at = NOW()
      WHERE ${whereId}
      RETURNING id
    `;
    const res = await pool.query(query, [String(id), startSelfieUrl || null]);
    if (!res.rows[0]) return null;
    return this.findById(res.rows[0].id);
  }

  async updateStartSelfie(id: number | string, startSelfieUrl: string): Promise<Trip | null> {
    const isNum = !isNaN(Number(id));
    const whereId = isNum ? '(id::text = $1 OR trip_number = $1)' : 'trip_number = $1';
    const query = `
      UPDATE trips
      SET start_selfie_url = $2,
          updated_at = NOW()
      WHERE ${whereId}
      RETURNING id
    `;
    const res = await pool.query(query, [String(id), startSelfieUrl]);
    if (!res.rows[0]) return null;
    return this.findById(res.rows[0].id);
  }

  async completeTrip(
    id: number | string,
    closureSelfieUrl?: string,
    shares?: {
      driver_share_percent?: number;
      platform_share_percent?: number;
      company_share_percent?: number;
      driver_share_amount?: number;
      platform_share_amount?: number;
      company_share_amount?: number;
    },
    client?: PoolClient,
  ): Promise<Trip | null> {
    const isNum = !isNaN(Number(id));
    const whereId = isNum ? '(id::text = $1 OR trip_number = $1)' : 'trip_number = $1';
    const query = `
      UPDATE trips
      SET status = 'completed',
          end_time = NOW(),
          closure_selfie_url = COALESCE($2, closure_selfie_url),
          driver_share_percent = COALESCE($3, driver_share_percent, 30.00),
          platform_share_percent = COALESCE($4, platform_share_percent, company_share_percent, 70.00),
          company_share_percent = COALESCE($4, company_share_percent, platform_share_percent, 70.00),
          driver_share_amount = COALESCE($5, driver_share_amount),
          platform_share_amount = COALESCE($6, platform_share_amount, company_share_amount),
          company_share_amount = COALESCE($6, company_share_amount, platform_share_amount),
          updated_at = NOW()
      WHERE ${whereId}
      RETURNING *
    `;
    const runner = client || pool;
    const res = await runner.query<Trip>(query, [
      String(id),
      closureSelfieUrl || null,
      shares?.driver_share_percent ?? null,
      shares?.platform_share_percent ?? shares?.company_share_percent ?? null,
      shares?.driver_share_amount ?? null,
      shares?.platform_share_amount ?? shares?.company_share_amount ?? null,
    ]);
    return res.rows[0] || null;
  }

  async completeTripWithClient(
    client: PoolClient,
    id: number | string,
    closureSelfieUrl?: string,
    shares?: {
      driver_share_percent?: number;
      platform_share_percent?: number;
      company_share_percent?: number;
      driver_share_amount?: number;
      platform_share_amount?: number;
      company_share_amount?: number;
    },
  ): Promise<Trip | null> {
    return this.completeTrip(id, closureSelfieUrl, shares, client);
  }

  async cancelTrip(id: number | string, reason?: string): Promise<Trip | null> {
    const isNum = !isNaN(Number(id));
    const whereId = isNum ? '(id::text = $1 OR trip_number = $1)' : 'trip_number = $1';
    const query = `
      UPDATE trips
      SET status = 'cancelled',
          notes = CASE WHEN $2::text IS NOT NULL THEN COALESCE(notes || ' | Cancellation reason: ' || $2, $2) ELSE notes END,
          updated_at = NOW()
      WHERE ${whereId}
      RETURNING *
    `;
    const res = await pool.query<Trip>(query, [String(id), reason || null]);
    return res.rows[0] || null;
  }

  async addExpense(data: {
    trip_id: number;
    expense_type: string;
    amount: number;
    description?: string | null;
    receipt_url: string;
  }): Promise<void> {
    await pool.query(
      `INSERT INTO trip_expenses (trip_id, expense_type, amount, description, receipt_url)
       VALUES ($1, $2, $3, $4, $5)`,
      [data.trip_id, data.expense_type, data.amount, data.description || null, data.receipt_url],
    );
  }
}

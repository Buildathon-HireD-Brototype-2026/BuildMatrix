import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Otp } from '../model/otps.model';

@Injectable()
export class OtpsRepository {
  async createOtp(
    otpCode: string,
    purpose: string,
    userId?: number,
    tripId?: number,
    expiryMinutes: number = 10,
  ): Promise<Otp> {
    const query = `
      INSERT INTO otps (user_id, trip_id, otp_code, purpose, status, attempts, expires_at)
      VALUES ($1, $2, $3, $4, 'pending', 0, NOW() + INTERVAL '${expiryMinutes} minutes')
      RETURNING *
    `;
    const res = await pool.query<Otp>(query, [
      userId || null,
      tripId || null,
      otpCode,
      purpose,
    ]);
    return res.rows[0];
  }

  async createOtpByPhone(
    phone: string,
    otpCode: string,
    purpose: string = 'driver_registration',
    expiryMinutes: number = 10,
  ): Promise<Otp> {
    const query = `
      INSERT INTO otps (otp_code, purpose, status, attempts, expires_at)
      VALUES ($1, $2, 'pending', 0, NOW() + INTERVAL '${expiryMinutes} minutes')
      RETURNING *
    `;
    const res = await pool.query<Otp>(query, [otpCode, `${purpose}_${phone}`]);
    return res.rows[0];
  }

  async createOtpByEmail(
    email: string,
    otpCode: string,
    purpose: string = 'company_password_reset',
    expiryMinutes: number = 10,
  ): Promise<Otp> {
    const query = `
      INSERT INTO otps (otp_code, purpose, status, attempts, expires_at)
      VALUES ($1, $2, 'pending', 0, NOW() + INTERVAL '${expiryMinutes} minutes')
      RETURNING *
    `;
    const res = await pool.query<Otp>(query, [otpCode, `${purpose}_${email}`]);
    return res.rows[0];
  }

  async findActiveOtp(
    purpose: string,
    userId?: number,
    tripId?: number,
  ): Promise<Otp | null> {
    let query = `
      SELECT * FROM otps
      WHERE purpose = $1 AND status = 'pending' AND expires_at > NOW()
    `;
    const params: any[] = [purpose];

    if (tripId) {
      query += ` AND trip_id = $2`;
      params.push(tripId);
    } else if (userId) {
      query += ` AND user_id = $2`;
      params.push(userId);
    }

    query += ` ORDER BY id DESC LIMIT 1`;
    const res = await pool.query<Otp>(query, params);
    return res.rows[0] || null;
  }

  async findActiveOtpByPhone(
    phone: string,
    purpose: string = 'driver_registration',
  ): Promise<Otp | null> {
    const query = `
      SELECT * FROM otps
      WHERE purpose = $1 AND status = 'pending' AND expires_at > NOW()
      ORDER BY id DESC LIMIT 1
    `;
    const res = await pool.query<Otp>(query, [`${purpose}_${phone}`]);
    return res.rows[0] || null;
  }

  async findActiveOtpByEmail(
    email: string,
    purpose: string = 'company_password_reset',
  ): Promise<Otp | null> {
    const query = `
      SELECT * FROM otps
      WHERE purpose = $1 AND status = 'pending' AND expires_at > NOW()
      ORDER BY id DESC LIMIT 1
    `;
    const res = await pool.query<Otp>(query, [`${purpose}_${email}`]);
    return res.rows[0] || null;
  }

  async incrementAttempts(id: number): Promise<void> {
    await pool.query('UPDATE otps SET attempts = attempts + 1 WHERE id = $1', [id]);
  }

  async markVerified(id: number): Promise<void> {
    await pool.query(
      "UPDATE otps SET status = 'verified', verified_at = NOW() WHERE id = $1",
      [id],
    );
  }

  async markExpired(id: number): Promise<void> {
    await pool.query("UPDATE otps SET status = 'expired' WHERE id = $1", [id]);
  }
}

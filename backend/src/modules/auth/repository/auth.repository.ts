import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { UserEntity } from '../model/auth.model';

@Injectable()
export class AuthRepository {
  async findByEmail(email: string): Promise<UserEntity | null> {
    const normalized = email.trim().toLowerCase();
    const query = 'SELECT * FROM users WHERE LOWER(TRIM(email)) = $1 LIMIT 1';
    const result = await pool.query<UserEntity>(query, [normalized]);
    return result.rows[0] || null;
  }

  async findByPhone(phone: string): Promise<UserEntity | null> {
    const raw = phone.trim();
    const digits = raw.replace(/\D/g, '');
    const last10 = digits.length >= 10 ? digits.slice(-10) : digits;

    const query = `
      SELECT * FROM users 
      WHERE phone = $1 
         OR phone = $2 
         OR phone = $3
         OR RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = $4
      LIMIT 1
    `;
    const result = await pool.query<UserEntity>(query, [
      raw,
      `+91 ${last10}`,
      `+91${last10}`,
      last10,
    ]);
    return result.rows[0] || null;
  }

  async findById(id: number): Promise<UserEntity | null> {
    const query = 'SELECT * FROM users WHERE id = $1 LIMIT 1';
    const result = await pool.query<UserEntity>(query, [id]);
    return result.rows[0] || null;
  }

  async findDriverStatusByUserId(userId: number): Promise<string | null> {
    const query = 'SELECT status FROM drivers WHERE user_id = $1 LIMIT 1';
    const result = await pool.query<{ status: string }>(query, [userId]);
    return result.rows[0]?.status || null;
  }

  async findCompanyStatusByCompanyId(companyId: number): Promise<string | null> {
    const query = 'SELECT status FROM companies WHERE id = $1 LIMIT 1';
    const result = await pool.query<{ status: string }>(query, [companyId]);
    return result.rows[0]?.status || null;
  }

  async revokeAllCompanyRefreshTokens(companyId: number): Promise<void> {
    await pool.query(
      `UPDATE refresh_tokens 
       SET revoked = TRUE, updated_at = NOW() 
       WHERE user_id IN (SELECT id FROM users WHERE company_id = $1)`,
      [companyId],
    );
  }


  async createUser(data: Partial<UserEntity>): Promise<UserEntity> {
    const query = `
      INSERT INTO users (company_id, name, email, phone, password_hash, role, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [
      data.company_id || null,
      data.name,
      data.email || null,
      data.phone || null,
      data.password_hash,
      data.role || 'driver',
      data.status || 'pending',
    ];
    const result = await pool.query<UserEntity>(query, values);
    return result.rows[0];
  }

  async createRefreshToken(
    userId: number,
    tokenHash: string,
    expiresAt: Date,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<any> {
    const query = `
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const result = await pool.query(query, [userId, tokenHash, expiresAt, ipAddress || null, userAgent || null]);
    return result.rows[0];
  }

  async findActiveRefreshTokensByUser(userId: number): Promise<any[]> {
    const query = `
      SELECT * FROM refresh_tokens 
      WHERE user_id = $1 AND revoked = FALSE AND expires_at > NOW()
      ORDER BY id DESC
    `;
    const result = await pool.query(query, [userId]);
    return result.rows;
  }

  async revokeRefreshToken(id: number): Promise<void> {
    await pool.query('UPDATE refresh_tokens SET revoked = TRUE, updated_at = NOW() WHERE id = $1', [id]);
  }

  async revokeAllUserRefreshTokens(userId: number): Promise<void> {
    await pool.query('UPDATE refresh_tokens SET revoked = TRUE, updated_at = NOW() WHERE user_id = $1', [userId]);
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [passwordHash, userId]);
  }
}

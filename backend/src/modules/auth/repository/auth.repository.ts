import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { UserEntity } from '../model/auth.model';

@Injectable()
export class AuthRepository {
  async findByEmail(email: string): Promise<UserEntity | null> {
    const query = 'SELECT * FROM users WHERE email = $1 LIMIT 1';
    const result = await pool.query<UserEntity>(query, [email]);
    return result.rows[0] || null;
  }

  async findByPhone(phone: string): Promise<UserEntity | null> {
    const query = 'SELECT * FROM users WHERE phone = $1 LIMIT 1';
    const result = await pool.query<UserEntity>(query, [phone]);
    return result.rows[0] || null;
  }

  async findById(id: number): Promise<UserEntity | null> {
    const query = 'SELECT * FROM users WHERE id = $1 LIMIT 1';
    const result = await pool.query<UserEntity>(query, [id]);
    return result.rows[0] || null;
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
}

import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { User } from '../model/users.model';

@Injectable()
export class UsersRepository {
  async findAll(): Promise<User[]> {
    const res = await pool.query<User>('SELECT id, company_id, name, email, phone, role, status, created_at, updated_at FROM users ORDER BY id DESC');
    return res.rows;
  }

  async findById(id: number): Promise<User | null> {
    const res = await pool.query<User>('SELECT id, company_id, name, email, phone, role, status, created_at, updated_at FROM users WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async updateStatus(id: number, status: string): Promise<User | null> {
    const res = await pool.query<User>('UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, company_id, name, email, phone, role, status, created_at, updated_at', [status, id]);
    return res.rows[0] || null;
  }

  async updateCompany(id: number, company_id: number): Promise<User | null> {
    const res = await pool.query<User>('UPDATE users SET company_id = $1, updated_at = NOW() WHERE id = $2 RETURNING id, company_id, name, email, phone, role, status, created_at, updated_at', [company_id, id]);
    return res.rows[0] || null;
  }
}

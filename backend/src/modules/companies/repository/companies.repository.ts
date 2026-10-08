import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Company } from '../model/companies.model';

@Injectable()
export class CompaniesRepository {
  async findAll(status?: string, search?: string): Promise<Company[]> {
    let query = 'SELECT * FROM companies WHERE 1=1';
    const values: any[] = [];
    let idx = 1;

    if (status) {
      query += ` AND status = $${idx++}`;
      values.push(status);
    }

    if (search) {
      query += ` AND (name ILIKE $${idx} OR email ILIKE $${idx} OR phone ILIKE $${idx} OR contact_name ILIKE $${idx})`;
      values.push(`%${search}%`);
      idx++;
    }

    query += ' ORDER BY id DESC';
    const res = await pool.query<Company>(query, values);
    return res.rows;
  }

  async findById(id: number): Promise<Company | null> {
    const res = await pool.query<Company>('SELECT * FROM companies WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async findByEmail(email: string): Promise<Company | null> {
    if (!email) return null;
    const normalized = email.trim().toLowerCase();
    const res = await pool.query<Company>(
      'SELECT * FROM companies WHERE LOWER(TRIM(email)) = $1 LIMIT 1',
      [normalized],
    );
    return res.rows[0] || null;
  }

  async create(data: Partial<Company>): Promise<Company> {
    const query = `
      INSERT INTO companies (name, contact_name, email, phone, address, driver_share_percent, company_share_percent, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const values = [
      data.name,
      data.contact_name || null,
      data.email ? data.email.trim().toLowerCase() : null,
      data.phone || null,
      data.address || null,
      data.driver_share_percent ?? 30.00,
      data.company_share_percent ?? 70.00,
      data.status || 'active',
    ];
    const res = await pool.query<Company>(query, values);
    return res.rows[0];
  }

  async updateSplit(id: number, driverShare: number, companyShare: number): Promise<Company | null> {
    const query = `
      UPDATE companies
      SET driver_share_percent = $1, company_share_percent = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;
    const res = await pool.query<Company>(query, [driverShare, companyShare, id]);
    return res.rows[0] || null;
  }

  async updateCompany(id: number, data: Partial<Company>): Promise<Company | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(data.name);
    }
    if (data.contact_name !== undefined) {
      fields.push(`contact_name = $${idx++}`);
      values.push(data.contact_name);
    }
    if (data.email !== undefined) {
      fields.push(`email = $${idx++}`);
      values.push(data.email);
    }
    if (data.phone !== undefined) {
      fields.push(`phone = $${idx++}`);
      values.push(data.phone);
    }
    if (data.address !== undefined) {
      fields.push(`address = $${idx++}`);
      values.push(data.address);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${idx++}`);
      values.push(data.status);
    }
    if (data.driver_share_percent !== undefined) {
      fields.push(`driver_share_percent = $${idx++}`);
      values.push(data.driver_share_percent);
    }
    if (data.company_share_percent !== undefined) {
      fields.push(`company_share_percent = $${idx++}`);
      values.push(data.company_share_percent);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE companies
      SET ${fields.join(', ')}
      WHERE id = $${idx}
      RETURNING *
    `;

    const res = await pool.query<Company>(query, values);
    return res.rows[0] || null;
  }

  async deleteCompany(id: number): Promise<Company | null> {
    const query = `
      UPDATE companies
      SET status = 'inactive', updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    const res = await pool.query<Company>(query, [id]);
    return res.rows[0] || null;
  }
}

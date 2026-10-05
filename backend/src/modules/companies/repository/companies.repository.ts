import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Company } from '../model/companies.model';

@Injectable()
export class CompaniesRepository {
  async findAll(): Promise<Company[]> {
    const res = await pool.query<Company>('SELECT * FROM companies ORDER BY id DESC');
    return res.rows;
  }

  async findById(id: number): Promise<Company | null> {
    const res = await pool.query<Company>('SELECT * FROM companies WHERE id = $1', [id]);
    return res.rows[0] || null;
  }

  async create(data: Partial<Company>): Promise<Company> {
    const query = `
      INSERT INTO companies (name, contact_name, email, phone, address, driver_share_percent, company_share_percent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [
      data.name,
      data.contact_name || null,
      data.email || null,
      data.phone || null,
      data.address || null,
      data.driver_share_percent ?? 30.00,
      data.company_share_percent ?? 70.00,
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
}

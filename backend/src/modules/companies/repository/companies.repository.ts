import { Injectable } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { Company, CompanyDocument } from '../model/companies.model';

@Injectable()
export class CompaniesRepository {
  async findAll(status?: string, search?: string): Promise<Company[]> {
    let query = 'SELECT *, COALESCE(platform_share_percent, company_share_percent, 70.00) AS platform_share_percent, COALESCE(company_share_percent, platform_share_percent, 70.00) AS company_share_percent FROM companies WHERE 1=1';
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
    const platformShare = data.platform_share_percent ?? data.company_share_percent ?? 70.00;
    const query = `
      INSERT INTO companies (name, contact_name, email, phone, address, driver_share_percent, company_share_percent, platform_share_percent, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const values = [
      data.name,
      data.contact_name || null,
      data.email ? data.email.trim().toLowerCase() : null,
      data.phone || null,
      data.address || null,
      data.driver_share_percent ?? 30.00,
      data.company_share_percent ?? platformShare,
      platformShare,
      data.status || 'onboarding',
    ];
    const res = await pool.query<Company>(query, values);
    return res.rows[0];
  }

  async updateSplit(id: number, driverShare: number, companyShare: number): Promise<Company | null> {
    const query = `
      UPDATE companies
      SET driver_share_percent = $1, company_share_percent = $2, platform_share_percent = $2, updated_at = NOW()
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
    const platformShare = data.platform_share_percent ?? data.company_share_percent;
    if (platformShare !== undefined) {
      fields.push(`platform_share_percent = $${idx++}`);
      values.push(platformShare);
      fields.push(`company_share_percent = $${idx++}`);
      values.push(platformShare);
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

  async revokeRefreshTokensByCompanyId(companyId: number): Promise<void> {
    await pool.query(
      `UPDATE refresh_tokens 
       SET revoked = TRUE, updated_at = NOW() 
       WHERE user_id IN (SELECT id FROM users WHERE company_id = $1)`,
      [companyId],
    );
  }

  async findDocumentsByCompanyId(companyId: number): Promise<CompanyDocument[]> {
    const query = `
      SELECT * FROM company_documents
      WHERE company_id = $1
      ORDER BY id DESC
    `;
    const res = await pool.query<CompanyDocument>(query, [companyId]);
    return res.rows;
  }

  async findDocumentById(companyId: number, documentId: number): Promise<CompanyDocument | null> {
    const query = `
      SELECT * FROM company_documents
      WHERE company_id = $1 AND id = $2
    `;
    const res = await pool.query<CompanyDocument>(query, [companyId, documentId]);
    return res.rows[0] || null;
  }

  async findByType(companyId: number, documentType: string): Promise<CompanyDocument | null> {
    const query = `
      SELECT * FROM company_documents
      WHERE company_id = $1 AND document_type = $2
      LIMIT 1
    `;
    const res = await pool.query<CompanyDocument>(query, [companyId, documentType]);
    return res.rows[0] || null;
  }

  async addDocument(
    companyId: number,
    data: {
      document_type: string;
      document_url: string;
      original_filename?: string;
      stored_filename?: string;
      mime_type?: string;
      file_size?: number;
      expiry_date?: string;
      notes?: string;
    },
  ): Promise<CompanyDocument> {
    const query = `
      INSERT INTO company_documents (
        company_id,
        document_type,
        document_url,
        original_filename,
        stored_filename,
        mime_type,
        file_size,
        expiry_date,
        verification_status,
        notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9)
      RETURNING *
    `;
    const values = [
      companyId,
      data.document_type,
      data.document_url,
      data.original_filename || null,
      data.stored_filename || null,
      data.mime_type || null,
      data.file_size || null,
      data.expiry_date || null,
      data.notes || null,
    ];
    const res = await pool.query<CompanyDocument>(query, values);
    return res.rows[0];
  }

  async updateDocumentStatus(
    companyId: number,
    documentId: number,
    status: string,
    notes?: string,
  ): Promise<CompanyDocument | null> {
    const query = `
      UPDATE company_documents
      SET verification_status = $1,
          notes = COALESCE($2, notes),
          updated_at = NOW()
      WHERE company_id = $3 AND id = $4
      RETURNING *
    `;
    const res = await pool.query<CompanyDocument>(query, [status, notes || null, companyId, documentId]);
    return res.rows[0] || null;
  }

  async deleteDocument(companyId: number, documentId: number): Promise<CompanyDocument | null> {
    const query = `
      DELETE FROM company_documents
      WHERE company_id = $1 AND id = $2
      RETURNING *
    `;
    const res = await pool.query<CompanyDocument>(query, [companyId, documentId]);
    return res.rows[0] || null;
  }

  async findUserByEmail(email: string): Promise<{ id: number } | null> {
    const res = await pool.query<{ id: number }>(
      "SELECT id FROM users WHERE LOWER(TRIM(email)) = $1 AND role IN ('admin', 'partner') LIMIT 1",
      [email.trim().toLowerCase()],
    );
    return res.rows[0] || null;
  }

  async createPartnerUser(data: {
    company_id: number;
    name: string;
    email: string;
    phone?: string | null;
    password_hash: string;
  }): Promise<{ id: number }> {
    const query = `
      INSERT INTO users (company_id, name, email, phone, password_hash, role, status)
      VALUES ($1, $2, $3, $4, $5, 'partner', 'active')
      RETURNING id
    `;
    const values = [
      data.company_id,
      data.name,
      data.email.trim().toLowerCase(),
      data.phone || null,
      data.password_hash,
    ];
    const res = await pool.query<{ id: number }>(query, values);
    return res.rows[0];
  }
}


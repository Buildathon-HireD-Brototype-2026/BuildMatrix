import { Injectable, Logger } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { PostalPincodeCacheEntity } from '../model/geo.model';

@Injectable()
export class GeoRepository {
  private readonly logger = new Logger(GeoRepository.name);

  /**
   * Ensure database caching table exists
   */
  async ensureCacheTable(): Promise<void> {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS postal_pincode_cache (
          pincode VARCHAR(6) PRIMARY KEY,
          state VARCHAR(100) NOT NULL,
          district VARCHAR(100) NOT NULL,
          localities JSONB DEFAULT '[]'::jsonb,
          source VARCHAR(50) DEFAULT 'india_post',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_postal_pincode_cache_state ON postal_pincode_cache(state);
      `);
      this.logger.log('Postal pincode cache table verified.');
    } catch (err: any) {
      this.logger.warn(`Could not verify postal_pincode_cache table: ${err.message}`);
    }
  }

  /**
   * Find cached postal pincode record
   */
  async findByPincode(pincode: string): Promise<PostalPincodeCacheEntity | null> {
    const dbRes = await pool.query<PostalPincodeCacheEntity>(
      `SELECT pincode, state, district, localities, source FROM postal_pincode_cache WHERE pincode = $1 LIMIT 1`,
      [pincode],
    );
    return dbRes.rows[0] || null;
  }

  /**
   * Upsert resolved postal pincode record
   */
  async upsertPincode(
    pincode: string,
    state: string,
    district: string,
    localities: string[],
    source: string,
  ): Promise<void> {
    await pool.query(
      `INSERT INTO postal_pincode_cache (pincode, state, district, localities, source, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, NOW())
       ON CONFLICT (pincode) DO UPDATE
       SET state = EXCLUDED.state,
           district = EXCLUDED.district,
           localities = EXCLUDED.localities,
           source = EXCLUDED.source,
           updated_at = NOW()`,
      [pincode, state, district, JSON.stringify(localities || []), source || 'india_post'],
    );
  }
}

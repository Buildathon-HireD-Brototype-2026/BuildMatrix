import { Injectable, Logger, BadRequestException, OnModuleInit, Optional } from '@nestjs/common';
import { pool } from '../../../shared/database/pool';
import { PincodeLookupResult } from '../types/geo.types';
import { OFFLINE_PIN_PREFIX_MAP, CIRCLE_FALLBACK } from '../model/geo.model';
import { GeoRepository } from '../repository/geo.repository';

export { PincodeLookupResult };

interface CacheEntry {
  data: PincodeLookupResult;
  expiresAt: number;
}

@Injectable()
export class GeoService implements OnModuleInit {
  private readonly logger = new Logger(GeoService.name);

  // Layer 1: In-Memory Cache (Process level LRU Map)
  private readonly memoryCache = new Map<string, CacheEntry>();
  private readonly MEMORY_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days TTL (Postal codes rarely change)
  private readonly MAX_CACHE_ENTRIES = 5000;

  constructor(@Optional() private readonly geoRepository?: GeoRepository) {}

  async onModuleInit() {
    await this.ensureCacheTable();
  }

  /**
   * Ensure database caching table exists
   */
  private async ensureCacheTable(): Promise<void> {
    if (this.geoRepository) {
      await this.geoRepository.ensureCacheTable();
      return;
    }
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
   * Main hybrid lookup entrypoint
   * Multi-tier resolution:
   * 1. In-memory Map cache (0ms)
   * 2. Database table cache (~2-5ms)
   * 3. External India Post Postal API (proxied via backend with timeout)
   * 4. Offline administrative prefix fallback
   */
  async lookupPincode(pincode: string): Promise<PincodeLookupResult> {
    const cleanPin = (pincode || '').trim();

    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      throw new BadRequestException({
        code: 'INVALID_PINCODE',
        message: 'Invalid Indian postal PIN code format. Must be a 6-digit number not starting with 0.',
      });
    }

    const now = Date.now();

    // ==========================================
    // LAYER 1: In-Memory Cache Lookup
    // ==========================================
    const cachedMemory = this.memoryCache.get(cleanPin);
    if (cachedMemory && cachedMemory.expiresAt > now) {
      return {
        ...cachedMemory.data,
        source: 'memory_cache',
      };
    }

    // ==========================================
    // LAYER 2: Database Cache Lookup (PostgreSQL)
    // ==========================================
    try {
      let row = this.geoRepository ? await this.geoRepository.findByPincode(cleanPin) : null;
      if (!this.geoRepository) {
        const dbRes = await pool.query<{
          pincode: string;
          state: string;
          district: string;
          localities: any;
          source: string;
        }>(
          `SELECT pincode, state, district, localities, source FROM postal_pincode_cache WHERE pincode = $1 LIMIT 1`,
          [cleanPin],
        );
        if (dbRes.rows.length > 0) {
          row = dbRes.rows[0];
        }
      }

      if (row) {
        let localities: string[] = [];
        if (Array.isArray(row.localities)) {
          localities = row.localities;
        } else if (typeof row.localities === 'string') {
          try {
            localities = JSON.parse(row.localities);
          } catch {
            localities = [];
          }
        }

        const result: PincodeLookupResult = {
          pincode: row.pincode,
          state: row.state,
          district: row.district,
          localities,
          source: 'db_cache',
        };

        // Populate Layer 1 in-memory cache
        this.setMemoryCache(cleanPin, result);
        return result;
      }
    } catch (dbErr: any) {
      this.logger.warn(`Database cache read failed for PIN ${cleanPin}: ${dbErr.message}`);
    }

    // ==========================================
    // LAYER 3: External India Post Postal Service Lookup
    // ==========================================
    try {
      const externalResult = await this.fetchExternalPostalApi(cleanPin);
      if (externalResult) {
        // Save to Layer 2: Database Cache (persisted on success)
        await this.saveToDatabase(externalResult);

        // Save to Layer 1: In-Memory Cache
        this.setMemoryCache(cleanPin, externalResult);

        return externalResult;
      }
    } catch (extErr: any) {
      this.logger.warn(`External postal API fetch failed for PIN ${cleanPin}: ${extErr.message}`);
    }

    // ==========================================
    // LAYER 4: Offline Prefix Fallback
    // ==========================================
    const fallbackResult = this.lookupOfflineFallback(cleanPin);
    if (fallbackResult) {
      // Cache in memory with shorter TTL (1 hour) so temporary external outages don't freeze forever
      this.memoryCache.set(cleanPin, {
        data: fallbackResult,
        expiresAt: now + 1000 * 60 * 60,
      });
      return fallbackResult;
    }

    throw new BadRequestException({
      code: 'PINCODE_NOT_FOUND',
      message: `Could not resolve location for postal PIN code ${cleanPin}. Please select State & District manually.`,
    });
  }

  /**
   * Fetch from official India Post postal API with timeout
   */
  private async fetchExternalPostalApi(pincode: string): Promise<PincodeLookupResult | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    try {
      const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'HireD-Fleet-Platform/1.0',
        },
      });

      clearTimeout(timeout);

      if (!response.ok) {
        return null;
      }

      const json = await response.json();
      if (
        Array.isArray(json) &&
        json[0]?.Status === 'Success' &&
        Array.isArray(json[0]?.PostOffice) &&
        json[0].PostOffice.length > 0
      ) {
        const postOffices = json[0].PostOffice;
        const firstPo = postOffices[0];
        const state = (firstPo.State || '').trim();
        const district = (firstPo.District || '').trim();
        const localities = Array.from(
          new Set(postOffices.map((po: any) => (po.Name || '').trim()).filter(Boolean)),
        ) as string[];

        if (state) {
          return {
            pincode,
            state,
            district: district || state,
            localities,
            source: 'external_api',
          };
        }
      }
    } catch {
      // Return null on timeout or network abort so offline fallback takes over
      return null;
    } finally {
      clearTimeout(timeout);
    }

    return null;
  }

  /**
   * Save resolved pincode to PostgreSQL table
   */
  private async saveToDatabase(result: PincodeLookupResult): Promise<void> {
    try {
      if (this.geoRepository) {
        await this.geoRepository.upsertPincode(
          result.pincode,
          result.state,
          result.district,
          result.localities || [],
          result.source || 'india_post',
        );
        return;
      }
      await pool.query(
        `INSERT INTO postal_pincode_cache (pincode, state, district, localities, source, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, NOW())
         ON CONFLICT (pincode) DO UPDATE
         SET state = EXCLUDED.state,
             district = EXCLUDED.district,
             localities = EXCLUDED.localities,
             source = EXCLUDED.source,
             updated_at = NOW()`,
        [
          result.pincode,
          result.state,
          result.district,
          JSON.stringify(result.localities || []),
          result.source || 'india_post',
        ],
      );
    } catch (err: any) {
      this.logger.warn(`Database insert error for PIN ${result.pincode}: ${err.message}`);
    }
  }

  /**
   * Store item in memory cache with size eviction limit
   */
  private setMemoryCache(pincode: string, result: PincodeLookupResult): void {
    if (this.memoryCache.size >= this.MAX_CACHE_ENTRIES) {
      // Simple eviction: remove oldest key
      const firstKey = this.memoryCache.keys().next().value;
      if (firstKey) this.memoryCache.delete(firstKey);
    }

    this.memoryCache.set(pincode, {
      data: result,
      expiresAt: Date.now() + this.MEMORY_CACHE_TTL_MS,
    });
  }

  /**
   * Offline hierarchy lookup based on 3-digit prefix and 1-digit postal circle
   */
  lookupOfflineFallback(pincode: string): PincodeLookupResult | null {
    const prefix3 = pincode.slice(0, 3);
    const prefix1 = pincode.slice(0, 1);

    if (OFFLINE_PIN_PREFIX_MAP[prefix3]) {
      const item = OFFLINE_PIN_PREFIX_MAP[prefix3];
      return {
        pincode,
        state: item.state,
        district: item.district,
        localities: [],
        source: 'offline_fallback',
      };
    }

    if (CIRCLE_FALLBACK[prefix1]) {
      const item = CIRCLE_FALLBACK[prefix1];
      return {
        pincode,
        state: item.state,
        district: item.district,
        localities: [],
        source: 'offline_fallback',
      };
    }

    return null;
  }
}

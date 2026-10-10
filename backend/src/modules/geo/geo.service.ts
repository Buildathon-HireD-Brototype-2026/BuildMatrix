import { Injectable, Logger, BadRequestException, OnModuleInit } from '@nestjs/common';
import { pool } from '../../shared/database/pool';

export interface PincodeLookupResult {
  pincode: string;
  state: string;
  district: string;
  localities: string[];
  source: 'memory_cache' | 'db_cache' | 'external_api' | 'offline_fallback';
}

interface CacheEntry {
  data: PincodeLookupResult;
  expiresAt: number;
}

/**
 * Built-in administrative prefix fallback dataset
 * Used if external postal API is unreachable or times out
 */
const OFFLINE_PIN_PREFIX_MAP: Record<string, { state: string; district: string }> = {
  // Kerala
  '682': { state: 'Kerala', district: 'Ernakulam (Kochi)' },
  '683': { state: 'Kerala', district: 'Ernakulam (Kochi)' },
  '684': { state: 'Kerala', district: 'Ernakulam (Kochi)' },
  '685': { state: 'Kerala', district: 'Idukki' },
  '686': { state: 'Kerala', district: 'Kottayam' },
  '688': { state: 'Kerala', district: 'Alappuzha' },
  '689': { state: 'Kerala', district: 'Pathanamthitta' },
  '680': { state: 'Kerala', district: 'Thrissur' },
  '690': { state: 'Kerala', district: 'Alappuzha' },
  '691': { state: 'Kerala', district: 'Kollam' },
  '695': { state: 'Kerala', district: 'Thiruvananthapuram' },
  '670': { state: 'Kerala', district: 'Kannur' },
  '671': { state: 'Kerala', district: 'Kasaragod' },
  '673': { state: 'Kerala', district: 'Kozhikode (Calicut)' },
  '676': { state: 'Kerala', district: 'Malappuram' },
  '678': { state: 'Kerala', district: 'Palakkad' },
  '679': { state: 'Kerala', district: 'Palakkad' },

  // Tamil Nadu
  '600': { state: 'Tamil Nadu', district: 'Chennai' },
  '601': { state: 'Tamil Nadu', district: 'Tiruvallur' },
  '602': { state: 'Tamil Nadu', district: 'Kanchipuram' },
  '603': { state: 'Tamil Nadu', district: 'Chengalpattu' },
  '605': { state: 'Tamil Nadu', district: 'Viluppuram' },
  '620': { state: 'Tamil Nadu', district: 'Tiruchirappalli' },
  '624': { state: 'Tamil Nadu', district: 'Dindigul' },
  '625': { state: 'Tamil Nadu', district: 'Madurai' },
  '627': { state: 'Tamil Nadu', district: 'Tirunelveli' },
  '628': { state: 'Tamil Nadu', district: 'Thoothukudi' },
  '629': { state: 'Tamil Nadu', district: 'Kanyakumari' },
  '632': { state: 'Tamil Nadu', district: 'Vellore' },
  '635': { state: 'Tamil Nadu', district: 'Krishnagiri' },
  '636': { state: 'Tamil Nadu', district: 'Salem' },
  '638': { state: 'Tamil Nadu', district: 'Erode' },
  '641': { state: 'Tamil Nadu', district: 'Coimbatore' },
  '642': { state: 'Tamil Nadu', district: 'Tiruppur' },
  '643': { state: 'Tamil Nadu', district: 'Nilgiris' },

  // Karnataka
  '560': { state: 'Karnataka', district: 'Bengaluru Urban' },
  '561': { state: 'Karnataka', district: 'Bengaluru Rural' },
  '562': { state: 'Karnataka', district: 'Ramanagara' },
  '563': { state: 'Karnataka', district: 'Kolar' },
  '570': { state: 'Karnataka', district: 'Mysuru' },
  '571': { state: 'Karnataka', district: 'Chamarajanagara' },
  '572': { state: 'Karnataka', district: 'Tumakuru' },
  '573': { state: 'Karnataka', district: 'Hassan' },
  '574': { state: 'Karnataka', district: 'Dakshina Kannada (Mangaluru)' },
  '575': { state: 'Karnataka', district: 'Dakshina Kannada (Mangaluru)' },
  '576': { state: 'Karnataka', district: 'Udupi' },
  '577': { state: 'Karnataka', district: 'Shivamogga' },
  '580': { state: 'Karnataka', district: 'Dharwad (Hubballi)' },
  '581': { state: 'Karnataka', district: 'Uttara Kannada' },
  '583': { state: 'Karnataka', district: 'Ballari' },
  '585': { state: 'Karnataka', district: 'Kalaburagi' },
  '586': { state: 'Karnataka', district: 'Vijayapura' },
  '590': { state: 'Karnataka', district: 'Belagavi' },

  // Maharashtra
  '400': { state: 'Maharashtra', district: 'Mumbai City' },
  '401': { state: 'Maharashtra', district: 'Thane' },
  '410': { state: 'Maharashtra', district: 'Pune' },
  '411': { state: 'Maharashtra', district: 'Pune' },
  '412': { state: 'Maharashtra', district: 'Pune' },
  '413': { state: 'Maharashtra', district: 'Solapur' },
  '414': { state: 'Maharashtra', district: 'Ahmednagar' },
  '415': { state: 'Maharashtra', district: 'Satara' },
  '416': { state: 'Maharashtra', district: 'Kolhapur' },
  '421': { state: 'Maharashtra', district: 'Thane' },
  '422': { state: 'Maharashtra', district: 'Nashik' },
  '424': { state: 'Maharashtra', district: 'Dhule' },
  '425': { state: 'Maharashtra', district: 'Jalgaon' },
  '431': { state: 'Maharashtra', district: 'Aurangabad (Chhatrapati Sambhaji Nagar)' },
  '440': { state: 'Maharashtra', district: 'Nagpur' },
  '444': { state: 'Maharashtra', district: 'Amravati' },

  // Delhi
  '110': { state: 'Delhi', district: 'New Delhi' },

  // Telangana
  '500': { state: 'Telangana', district: 'Hyderabad' },
  '501': { state: 'Telangana', district: 'Ranga Reddy' },
  '502': { state: 'Telangana', district: 'Sangareddy' },
  '503': { state: 'Telangana', district: 'Nizamabad' },
  '505': { state: 'Telangana', district: 'Karimnagar' },
  '506': { state: 'Telangana', district: 'Warangal' },
  '507': { state: 'Telangana', district: 'Khammam' },

  // Andhra Pradesh
  '515': { state: 'Andhra Pradesh', district: 'Ananthapuramu' },
  '516': { state: 'Andhra Pradesh', district: 'YSR Kadapa' },
  '517': { state: 'Andhra Pradesh', district: 'Tirupati' },
  '518': { state: 'Andhra Pradesh', district: 'Kurnool' },
  '520': { state: 'Andhra Pradesh', district: 'NTR (Vijayawada)' },
  '521': { state: 'Andhra Pradesh', district: 'Krishna' },
  '522': { state: 'Andhra Pradesh', district: 'Guntur' },
  '524': { state: 'Andhra Pradesh', district: 'Sri Potti Sriramulu Nellore' },
  '530': { state: 'Andhra Pradesh', district: 'Visakhapatnam' },
  '533': { state: 'Andhra Pradesh', district: 'Kakinada' },

  // Uttar Pradesh
  '201': { state: 'Uttar Pradesh', district: 'Ghaziabad' },
  '202': { state: 'Uttar Pradesh', district: 'Aligarh' },
  '203': { state: 'Uttar Pradesh', district: 'Bulandshahr' },
  '208': { state: 'Uttar Pradesh', district: 'Kanpur Nagar' },
  '209': { state: 'Uttar Pradesh', district: 'Kanpur Dehat' },
  '211': { state: 'Uttar Pradesh', district: 'Prayagraj' },
  '221': { state: 'Uttar Pradesh', district: 'Varanasi' },
  '226': { state: 'Uttar Pradesh', district: 'Lucknow' },
  '243': { state: 'Uttar Pradesh', district: 'Bareilly' },
  '244': { state: 'Uttar Pradesh', district: 'Moradabad' },
  '250': { state: 'Uttar Pradesh', district: 'Meerut' },
  '281': { state: 'Uttar Pradesh', district: 'Mathura' },
  '282': { state: 'Uttar Pradesh', district: 'Agra' },

  // West Bengal
  '700': { state: 'West Bengal', district: 'Kolkata' },
  '711': { state: 'West Bengal', district: 'Howrah' },
  '712': { state: 'West Bengal', district: 'Hooghly' },
  '713': { state: 'West Bengal', district: 'Paschim Bardhaman' },
  '734': { state: 'West Bengal', district: 'Darjeeling' },

  // Gujarat
  '380': { state: 'Gujarat', district: 'Ahmedabad' },
  '382': { state: 'Gujarat', district: 'Gandhinagar' },
  '390': { state: 'Gujarat', district: 'Vadodara' },
  '395': { state: 'Gujarat', district: 'Surat' },
  '360': { state: 'Gujarat', district: 'Rajkot' },

  // Rajasthan
  '302': { state: 'Rajasthan', district: 'Jaipur' },
  '305': { state: 'Rajasthan', district: 'Ajmer' },
  '313': { state: 'Rajasthan', district: 'Udaipur' },
  '324': { state: 'Rajasthan', district: 'Kota' },
  '342': { state: 'Rajasthan', district: 'Jodhpur' },

  // Haryana
  '122': { state: 'Haryana', district: 'Gurugram' },
  '121': { state: 'Haryana', district: 'Faridabad' },
  '131': { state: 'Haryana', district: 'Sonipat' },
  '132': { state: 'Haryana', district: 'Panipat' },
  '133': { state: 'Haryana', district: 'Ambala' },
  '134': { state: 'Haryana', district: 'Panchkula' },

  // Punjab & Chandigarh
  '141': { state: 'Punjab', district: 'Ludhiana' },
  '143': { state: 'Punjab', district: 'Amritsar' },
  '144': { state: 'Punjab', district: 'Jalandhar' },
  '147': { state: 'Punjab', district: 'Patiala' },
  '140': { state: 'Punjab', district: 'Mohali (SAS Nagar)' },
  '160': { state: 'Chandigarh', district: 'Chandigarh' },

  // Madhya Pradesh
  '452': { state: 'Madhya Pradesh', district: 'Indore' },
  '456': { state: 'Madhya Pradesh', district: 'Ujjain' },
  '462': { state: 'Madhya Pradesh', district: 'Bhopal' },
  '474': { state: 'Madhya Pradesh', district: 'Gwalior' },
  '482': { state: 'Madhya Pradesh', district: 'Jabalpur' },

  // Bihar
  '800': { state: 'Bihar', district: 'Patna' },
  '823': { state: 'Bihar', district: 'Gaya' },
  '842': { state: 'Bihar', district: 'Muzaffarpur' },
  '854': { state: 'Bihar', district: 'Purnia' },

  // Odisha
  '751': { state: 'Odisha', district: 'Khordha (Bhubaneswar)' },
  '753': { state: 'Odisha', district: 'Cuttack' },
  '769': { state: 'Odisha', district: 'Sundargarh (Rourkela)' },

  // Assam
  '781': { state: 'Assam', district: 'Kamrup Metropolitan (Guwahati)' },
  '786': { state: 'Assam', district: 'Dibrugarh' },

  // Goa
  '403': { state: 'Goa', district: 'North Goa' },

  // Jammu & Kashmir
  '190': { state: 'Jammu and Kashmir', district: 'Srinagar' },
  '180': { state: 'Jammu and Kashmir', district: 'Jammu' },

  // Uttarakhand
  '248': { state: 'Uttarakhand', district: 'Dehradun' },
  '249': { state: 'Uttarakhand', district: 'Haridwar' },

  // Jharkhand
  '834': { state: 'Jharkhand', district: 'Ranchi' },
  '831': { state: 'Jharkhand', district: 'East Singhbhum (Jamshedpur)' },
  '826': { state: 'Jharkhand', district: 'Dhanbad' },

  // Chhattisgarh
  '492': { state: 'Chhattisgarh', district: 'Raipur' },
  '490': { state: 'Chhattisgarh', district: 'Durg (Bhilai)' },

  // Himachal Pradesh
  '171': { state: 'Himachal Pradesh', district: 'Shimla' },
  '176': { state: 'Himachal Pradesh', district: 'Kangra (Dharamshala)' },
};

const CIRCLE_FALLBACK: Record<string, { state: string; district: string }> = {
  '1': { state: 'Delhi', district: 'Delhi' },
  '2': { state: 'Uttar Pradesh', district: 'Lucknow' },
  '3': { state: 'Rajasthan', district: 'Jaipur' },
  '4': { state: 'Maharashtra', district: 'Mumbai' },
  '5': { state: 'Andhra Pradesh', district: 'Amaravati' },
  '6': { state: 'Kerala', district: 'Ernakulam' },
  '7': { state: 'West Bengal', district: 'Kolkata' },
  '8': { state: 'Bihar', district: 'Patna' },
};

@Injectable()
export class GeoService implements OnModuleInit {
  private readonly logger = new Logger(GeoService.name);

  // Layer 1: In-Memory Cache (Process level LRU Map)
  private readonly memoryCache = new Map<string, CacheEntry>();
  private readonly MEMORY_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days TTL (Postal codes rarely change)
  private readonly MAX_CACHE_ENTRIES = 5000;

  async onModuleInit() {
    await this.ensureCacheTable();
  }

  /**
   * Ensure database caching table exists
   */
  private async ensureCacheTable(): Promise<void> {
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
        const row = dbRes.rows[0];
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
        // Save to Layer 2: Database Cache (non-blocking)
        this.saveToDatabase(externalResult).catch((err) => {
          this.logger.warn(`Failed to persist PIN ${cleanPin} to DB cache: ${err.message}`);
        });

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

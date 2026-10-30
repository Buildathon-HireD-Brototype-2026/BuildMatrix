import { Injectable, Logger } from '@nestjs/common';
import * as https from 'https';
import { PlaceSuggestion } from '../types/geo.types';

export { PlaceSuggestion };

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat?: string;
  lon?: string;
  type?: string;
  class?: string;
  importance?: number;
  address?: {
    road?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
    postcode?: string;
    amenity?: string;
    building?: string;
  };
}

interface CacheEntry {
  results: PlaceSuggestion[];
  expiresAt: number;
}

/**
 * Address autocomplete powered by Nominatim (OpenStreetMap).
 *
 * ✅ Free — no API key, no billing
 * ✅ In-memory LRU cache — repeated queries hit 0ms, not ~400ms
 * ✅ Smart deduplication & type tagging
 * ✅ Respects Nominatim 1-req/s policy (debounced on frontend)
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);

  // LRU cache: normalised query → suggestions
  private readonly cache = new Map<string, CacheEntry>();
  private readonly CACHE_TTL_MS = 1000 * 60 * 30;   // 30 min
  private readonly MAX_CACHE_SIZE = 2000;

  async autocomplete(
    input: string,
    _sessionToken?: string,
    countryCode = 'in',
  ): Promise<PlaceSuggestion[]> {
    const trimmed = input.trim();
    if (trimmed.length < 3) return [];

    const cacheKey = `${countryCode}:${trimmed.toLowerCase()}`;

    // ── Layer 1: in-memory cache ──────────────────────────────────────────
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      // Move to end (LRU touch)
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return cached.results;
    }

    // ── Layer 2: Nominatim search ─────────────────────────────────────────
    const params = new URLSearchParams({
      q: trimmed,
      format: 'json',
      addressdetails: '1',
      limit: '8',                    // fetch more then deduplicate
      countrycodes: countryCode.toLowerCase(),
      dedupe: '1',
      'accept-language': 'en',
    });

    try {
      const raw = await this.httpsGet<NominatimResult[]>(
        'nominatim.openstreetmap.org',
        `/search?${params.toString()}`,
      );

      const results = this.processResults(raw);
      this.setCache(cacheKey, results);
      return results;
    } catch (err: any) {
      this.logger.warn(`Nominatim error: ${err.message}`);
      return [];
    }
  }

  // ── Result processing ───────────────────────────────────────────────────

  private processResults(raw: NominatimResult[]): PlaceSuggestion[] {
    const seen = new Set<string>();

    return raw
      .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))
      .map(r => this.toSuggestion(r))
      .filter(s => {
        // Deduplicate by normalised main_text + state
        const key = s.main_text.toLowerCase() + '|' + s.secondary_text.split(',').pop()?.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);
  }

  private toSuggestion(r: NominatimResult): PlaceSuggestion {
    const addr = r.address ?? {};
    const parts = r.display_name.split(', ');

    // Build clean main_text: road + suburb OR amenity + city
    let main = '';
    let secondary = '';

    if (addr.road) {
      main = addr.road;
      if (addr.suburb || addr.neighbourhood) main += `, ${addr.suburb ?? addr.neighbourhood}`;
      const city = addr.city ?? addr.town ?? addr.village ?? '';
      const state = addr.state ?? '';
      secondary = [city, state, addr.postcode].filter(Boolean).join(', ');
    } else if (addr.amenity || addr.building) {
      main = addr.amenity ?? addr.building ?? parts[0];
      secondary = parts.slice(1, 4).join(', ');
    } else {
      // Locality / city / village
      main = parts.slice(0, 2).join(', ');
      secondary = parts.slice(2, 5).join(', ');
    }

    // Determine result type for frontend icon/grouping
    const cls = r.class ?? '';
    const type_: PlaceSuggestion['type'] =
      cls === 'highway' || addr.road ? 'road' :
      cls === 'amenity' || cls === 'tourism' || cls === 'shop' ? 'poi' :
      cls === 'place' || cls === 'boundary' ? 'locality' :
      'place';

    return {
      description: r.display_name,
      place_id: String(r.place_id),
      main_text: main || parts[0] || r.display_name,
      secondary_text: secondary || parts.slice(1, 4).join(', '),
      type: type_,
      lat: r.lat ? Number(r.lat) : undefined,
      lon: r.lon ? Number(r.lon) : undefined,
    };
  }

  // ── LRU cache helpers ───────────────────────────────────────────────────

  private setCache(key: string, results: PlaceSuggestion[]): void {
    if (this.cache.size >= this.MAX_CACHE_SIZE) {
      // Evict oldest entry
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(key, { results, expiresAt: Date.now() + this.CACHE_TTL_MS });
  }

  // ── HTTP helper ─────────────────────────────────────────────────────────

  private httpsGet<T>(hostname: string, path: string): Promise<T> {
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname,
          path,
          method: 'GET',
          headers: {
            'User-Agent': 'HireD-Fleet-Platform/1.0 (contact@hired.com)',
            'Accept': 'application/json',
            'Accept-Language': 'en',
          },
        },
        res => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => {
            try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as T); }
            catch { reject(new Error('Failed to parse Nominatim response')); }
          });
        },
      );
      req.setTimeout(6000, () => req.destroy(new Error('Nominatim timeout')));
      req.on('error', reject);
      req.end();
    });
  }
}

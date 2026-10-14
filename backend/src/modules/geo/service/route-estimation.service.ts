import { Injectable, Logger } from '@nestjs/common';
import * as https from 'https';
import { RouteEstimate, AddressCoordinates } from '../types/geo.types';

export { RouteEstimate, AddressCoordinates };

interface NominatimGeocode { lat: string; lon: string; display_name: string; }
interface OsrmRoute {
  routes: Array<{ distance: number; duration: number }>;
  code: string;
}

interface CacheEntry { result: RouteEstimate; expiresAt: number; }

const NOMINATIM_HOST = 'nominatim.openstreetmap.org';
const OSRM_HOST      = 'router.project-osrm.org';
const CACHE_TTL_MS   = 1000 * 60 * 60 * 6;  // 6 hours
const MAX_CACHE      = 500;

/**
 * Estimates driving distance and duration between two text addresses.
 *
 * Pipeline:
 *  1. Geocode pickup address  → lat/lon   (Nominatim, free)
 *  2. Geocode drop address    → lat/lon   (Nominatim, free)
 *  3. Driving route           → km + min  (OSRM public API, free)
 *  4. Cache result 6h per pickup+drop pair
 *  5. Fallback: straight-line Haversine if OSRM fails
 *
 * No API key, no billing, no new npm packages.
 */
@Injectable()
export class RouteEstimationService {
  private readonly logger = new Logger(RouteEstimationService.name);
  private readonly cache  = new Map<string, CacheEntry>();

  async estimate(pickupAddress: string, dropAddress: string): Promise<RouteEstimate> {
    const key = `${pickupAddress.toLowerCase().trim()}||${dropAddress.toLowerCase().trim()}`;

    // ── Cache hit ───────────────────────────────────────────────────────────
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      this.cache.delete(key);
      this.cache.set(key, cached); // LRU touch
      return cached.result;
    }

    // ── Geocode both addresses in parallel ──────────────────────────────────
    const [pickupGeo, dropGeo] = await Promise.all([
      this.geocode(pickupAddress),
      this.geocode(dropAddress),
    ]);

    if (!pickupGeo || !dropGeo) {
      this.logger.warn(`Geocoding failed — pickup: ${!!pickupGeo}, drop: ${!!dropGeo}`);
      const result: RouteEstimate = {
        distance_km: 0, duration_minutes: 0,
        pickup_coords: pickupGeo ? { lat: Number(pickupGeo.lat), lon: Number(pickupGeo.lon) } : null,
        drop_coords:   dropGeo   ? { lat: Number(dropGeo.lat),   lon: Number(dropGeo.lon)   } : null,
        source: 'unavailable',
      };
      return result;
    }

    const pickupCoords = { lat: Number(pickupGeo.lat), lon: Number(pickupGeo.lon) };
    const dropCoords   = { lat: Number(dropGeo.lat),   lon: Number(dropGeo.lon)   };

    // ── OSRM routing ────────────────────────────────────────────────────────
    try {
      const osrm = await this.osrmRoute(pickupCoords, dropCoords);
      if (osrm && osrm.routes?.length) {
        const route = osrm.routes[0];
        const result: RouteEstimate = {
          distance_km:      Math.round((route.distance / 1000) * 10) / 10,
          duration_minutes: Math.round(route.duration / 60),
          pickup_coords:    pickupCoords,
          drop_coords:      dropCoords,
          source:           'osrm',
        };
        this.setCache(key, result);
        return result;
      }
    } catch (err: any) {
      this.logger.warn(`OSRM routing failed: ${err.message} — falling back to straight-line`);
    }

    // ── Straight-line fallback (Haversine × 1.3 road factor) ───────────────
    const straightKm    = this.haversineKm(pickupCoords, dropCoords);
    const roadKm        = Math.round(straightKm * 1.3 * 10) / 10;
    const avgSpeedKmH   = 40; // conservative urban average
    const durationMin   = Math.round((roadKm / avgSpeedKmH) * 60);

    const fallbackResult: RouteEstimate = {
      distance_km:      roadKm,
      duration_minutes: durationMin,
      pickup_coords:    pickupCoords,
      drop_coords:      dropCoords,
      source:           'straight_line',
    };
    this.setCache(key, fallbackResult);
    return fallbackResult;
  }

  // ── Geocoding ──────────────────────────────────────────────────────────────

  private async geocode(address: string): Promise<NominatimGeocode | null> {
    const params = new URLSearchParams({
      q: address.trim(),
      format: 'json',
      limit: '1',
      countrycodes: 'in',
    });
    try {
      const results = await this.httpsGet<NominatimGeocode[]>(
        NOMINATIM_HOST,
        `/search?${params}`,
        { 'User-Agent': 'HireD-Fleet-Platform/1.0 (contact@hired.com)', 'Accept': 'application/json' },
      );
      return results?.[0] ?? null;
    } catch (err: any) {
      this.logger.warn(`Geocode failed for "${address}": ${err.message}`);
      return null;
    }
  }

  // ── OSRM routing ───────────────────────────────────────────────────────────

  private osrmRoute(
    from: { lat: number; lon: number },
    to:   { lat: number; lon: number },
  ): Promise<OsrmRoute> {
    const path = `/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`;
    return this.httpsGet<OsrmRoute>(OSRM_HOST, path, {
      'User-Agent': 'HireD-Fleet-Platform/1.0',
      'Accept': 'application/json',
    });
  }

  // ── Haversine straight-line distance ──────────────────────────────────────

  private haversineKm(
    a: { lat: number; lon: number },
    b: { lat: number; lon: number },
  ): number {
    const R  = 6371;
    const dL = ((b.lat - a.lat) * Math.PI) / 180;
    const dO = ((b.lon - a.lon) * Math.PI) / 180;
    const h  =
      Math.sin(dL / 2) ** 2 +
      Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dO / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  // ── LRU cache ─────────────────────────────────────────────────────────────

  private setCache(key: string, result: RouteEstimate): void {
    if (this.cache.size >= MAX_CACHE) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(key, { result, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  // ── Native HTTPS GET ──────────────────────────────────────────────────────

  private httpsGet<T>(hostname: string, path: string, headers: Record<string, string>): Promise<T> {
    return new Promise((resolve, reject) => {
      const req = https.request({ hostname, path, method: 'GET', headers }, res => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as T); }
          catch { reject(new Error(`Failed to parse response from ${hostname}${path}`)); }
        });
      });
      req.setTimeout(7000, () => req.destroy(new Error(`Request to ${hostname} timed out`)));
      req.on('error', reject);
      req.end();
    });
  }
}

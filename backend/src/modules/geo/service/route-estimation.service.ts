import { Injectable, Logger } from '@nestjs/common';
import * as https from 'https';
import { RouteEstimate, AddressCoordinates } from '../types/geo.types';

export { RouteEstimate, AddressCoordinates };

interface NominatimGeocode { lat: string; lon: string; display_name: string; }
interface OsrmRoute {
  routes: Array<{
    distance: number;
    duration: number;
    geometry?: {
      coordinates: Array<[number, number]>;
      type: string;
    };
  }>;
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

  async estimate(
    pickupAddress: string,
    dropAddress: string,
    knownPickupCoords?: AddressCoordinates | null,
    knownDropCoords?: AddressCoordinates | null,
  ): Promise<RouteEstimate> {
    const key = `${pickupAddress.toLowerCase().trim()}||${dropAddress.toLowerCase().trim()}`;

    // ── Cache hit ───────────────────────────────────────────────────────────
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      this.cache.delete(key);
      this.cache.set(key, cached); // LRU touch
      return cached.result;
    }

    // ── Resolve both coordinates in parallel ────────────────────────────────
    const [pickupCoords, dropCoords] = await Promise.all([
      knownPickupCoords && !isNaN(knownPickupCoords.lat) && !isNaN(knownPickupCoords.lon)
        ? Promise.resolve(knownPickupCoords)
        : this.resolveCoordinates(pickupAddress),
      knownDropCoords && !isNaN(knownDropCoords.lat) && !isNaN(knownDropCoords.lon)
        ? Promise.resolve(knownDropCoords)
        : this.resolveCoordinates(dropAddress),
    ]);

    if (!pickupCoords || !dropCoords) {
      this.logger.warn(`Geocoding failed — pickup: ${!!pickupCoords}, drop: ${!!dropCoords}`);
      const result: RouteEstimate = {
        distance_km: 0, duration_minutes: 0,
        pickup_coords: pickupCoords ?? null,
        drop_coords:   dropCoords   ?? null,
        source: 'unavailable',
      };
      return result;
    }

    // ── OSRM routing ────────────────────────────────────────────────────────
    try {
      const osrm = await this.osrmRoute(pickupCoords, dropCoords);
      if (osrm && osrm.routes?.length) {
        const route = osrm.routes[0];
        const distanceKm = Math.round((route.distance / 1000) * 10) / 10;
        const rawMinutes = Math.round(route.duration / 60);
        const calibratedMinutes = this.calibrateDrivingDuration(distanceKm, rawMinutes);

        const coords = route.geometry?.coordinates;
        const polyline: [number, number][] =
          coords && coords.length > 0
            ? coords.map(([lon, lat]) => [lat, lon])
            : [[pickupCoords.lat, pickupCoords.lon], [dropCoords.lat, dropCoords.lon]];

        const result: RouteEstimate = {
          distance_km:      distanceKm,
          duration_minutes: calibratedMinutes,
          pickup_coords:    pickupCoords,
          drop_coords:      dropCoords,
          polyline,
          source:           'osrm',
        };
        this.setCache(key, result);
        return result;
      }
    } catch (err: any) {
      this.logger.warn(`OSRM routing failed: ${err.message} — falling back to straight-line`);
    }

    // ── Straight-line fallback (Haversine × 1.35 road factor) ───────────────
    const straightKm    = this.haversineKm(pickupCoords, dropCoords);
    const roadKm        = Math.round(straightKm * 1.35 * 10) / 10;
    const durationMin   = this.calibrateDrivingDuration(roadKm, Math.round((roadKm / 50) * 60));

    const fallbackResult: RouteEstimate = {
      distance_km:      roadKm,
      duration_minutes: durationMin,
      pickup_coords:    pickupCoords,
      drop_coords:      dropCoords,
      polyline:         [[pickupCoords.lat, pickupCoords.lon], [dropCoords.lat, dropCoords.lon]],
      source:           'straight_line',
    };
    this.setCache(key, fallbackResult);
    return fallbackResult;
  }

  /**
   * Calibrate theoretical free-flow OSRM driving duration for Indian road conditions.
   *
   * OSRM assumes European highway/free-flow speeds (~55-80 km/h) with zero congestion,
   * no traffic lights, no speed breakers, and no town bottlenecks.
   *
   * In reality on Indian roads (especially corridors like Kerala / urban & semi-urban India):
   * - Short/city trips (<15 km): Average speed ~20-25 km/h (multiplier ~2.4)
   * - Town/suburban corridors (15-45 km): Average speed ~26-30 km/h (multiplier ~2.05)
   *   (e.g., Koduvally to Kozhikode, 26 km: OSRM gives 28 min -> Calibrated: 58 min, matching Google Maps)
   * - State highways / inter-district (45-100 km): Average speed ~35-42 km/h (multiplier ~1.75)
   * - National highways (100-200 km): Average speed ~45-52 km/h (multiplier ~1.5)
   * - Long expressway corridors (>200 km): Average speed ~55-65 km/h (multiplier ~1.3)
   */
  private calibrateDrivingDuration(distanceKm: number, rawOsrmMinutes: number): number {
    if (distanceKm <= 0 || rawOsrmMinutes <= 0) return 0;

    let factor: number;
    if (distanceKm < 15) {
      factor = 2.4;
    } else if (distanceKm < 45) {
      factor = 2.05;
    } else if (distanceKm < 100) {
      factor = 1.75;
    } else if (distanceKm < 200) {
      factor = 1.5;
    } else {
      factor = 1.3;
    }

    const estimated = Math.round(rawOsrmMinutes * factor);

    // Realistic bounds: clamp between 16 km/h (heavy urban gridlock) and 70 km/h (expressway)
    const minMinutes = Math.round((distanceKm / 70) * 60);
    const maxMinutes = Math.round((distanceKm / 16) * 60);

    return Math.max(minMinutes, Math.min(maxMinutes, estimated));
  }

  // ── Geocoding with progressive fallback ─────────────────────────────────────

  private async resolveCoordinates(address: string): Promise<AddressCoordinates | null> {
    const candidates = this.buildGeocodeCandidates(address);
    for (const query of candidates) {
      const geo = await this.geocode(query);
      if (geo && !isNaN(Number(geo.lat)) && !isNaN(Number(geo.lon))) {
        return { lat: Number(geo.lat), lon: Number(geo.lon) };
      }
    }
    return null;
  }

  private buildGeocodeCandidates(rawAddress: string): string[] {
    const candidates: string[] = [];
    const clean = (rawAddress || '').trim();
    if (!clean) return candidates;

    // 1. Full original address
    candidates.push(clean);

    const rawParts = clean.split(',').map(p => p.trim()).filter(Boolean);
    if (rawParts.length <= 1) return candidates;

    // 2. Remove duplicates / consecutive duplicate segments (e.g. "Ramesh Store, Ramesh Store")
    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const part of rawParts) {
      const lower = part.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        deduped.push(part);
      }
    }

    const dedupedStr = deduped.join(', ');
    if (dedupedStr !== clean && deduped.length >= 1) {
      candidates.push(dedupedStr);
    }

    // 3. Progressive stripping of specific front tokens (shop name, door/flat number, etc.)
    const baseParts = deduped.length > 2 ? deduped : rawParts;
    for (let i = 1; i < baseParts.length - 1; i++) {
      const stripped = baseParts.slice(i).join(', ');
      if (!candidates.includes(stripped)) {
        candidates.push(stripped);
      }
      if (candidates.length >= 4) break;
    }

    // 4. Postal PIN code fallback (e.g. 6-digit PIN in address)
    const pinMatch = clean.match(/\b([1-9][0-9]{5})\b/);
    if (pinMatch) {
      const pin = pinMatch[1];
      const pinQuery = `${pin}, India`;
      if (!candidates.includes(pinQuery)) {
        candidates.push(pinQuery);
      }
    }

    return candidates;
  }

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
    const path = `/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=simplified&geometries=geojson`;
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

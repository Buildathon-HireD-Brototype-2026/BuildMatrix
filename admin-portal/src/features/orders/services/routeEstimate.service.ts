import { apiClient } from '../../../services/apiClient';

export interface RouteEstimate {
  distance_km: number;
  duration_minutes: number;
  source: 'osrm' | 'straight_line' | 'unavailable';
}

interface BackendResponse {
  success: boolean;
  data: RouteEstimate;
}

/**
 * Calls POST /api/v1/geo/estimate-route and returns the calculated route estimate.
 * The backend geocodes both addresses via Nominatim and routes via OSRM,
 * falling back to straight-line distance if routing is unavailable.
 */
export async function fetchRouteEstimate(
  pickupLocation: string,
  dropLocation: string,
  coords?: {
    pickupCoords?: { lat: number; lon: number } | null;
    dropCoords?: { lat: number; lon: number } | null;
  },
  signal?: AbortSignal,
): Promise<RouteEstimate | null> {
  try {
    const res = await apiClient.post<BackendResponse>(
      '/geo/estimate-route',
      {
        pickup_location: pickupLocation,
        drop_location: dropLocation,
        pickup_lat: coords?.pickupCoords?.lat,
        pickup_lon: coords?.pickupCoords?.lon,
        drop_lat: coords?.dropCoords?.lat,
        drop_lon: coords?.dropCoords?.lon,
      },
      { signal },
    );
    if (!res || !res.data || res.data.source === 'unavailable') {
      return null;
    }
    return res.data;
  } catch {
    return null;
  }
}

/** Format minutes into human-readable format e.g. "1h 15min" or "45 min" */
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

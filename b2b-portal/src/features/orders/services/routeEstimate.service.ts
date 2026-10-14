import { api } from '../../../services/api';

export interface RouteEstimate {
  distance_km: number;
  duration_minutes: number;
  source: 'osrm' | 'straight_line' | 'unavailable';
}

interface BackendResponse {
  success: true;
  data: RouteEstimate;
}

/**
 * Calls POST /api/v1/geo/estimate-route and returns the estimate.
 * The backend geocodes both addresses and routes via OSRM.
 * Result is read-only for company users — admin sets the final trip amount.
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
    const { data } = await api.post<BackendResponse>(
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
    if (data?.data?.source === 'unavailable') return null;
    return data.data;
  } catch {
    return null;
  }
}

/** Format minutes as "Xh Ym" or "Ym" */
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

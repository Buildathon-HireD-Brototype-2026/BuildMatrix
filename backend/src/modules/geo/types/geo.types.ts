export interface PincodeLookupResult {
  pincode: string;
  state: string;
  district: string;
  localities: string[];
  source: 'memory_cache' | 'db_cache' | 'external_api' | 'offline_fallback';
}

export interface PlaceSuggestion {
  description: string;
  place_id: string;
  main_text: string;
  secondary_text: string;
  type: 'locality' | 'road' | 'poi' | 'place';
  lat?: number;
  lon?: number;
}

export interface AddressCoordinates {
  lat: number;
  lon: number;
}

export interface RouteEstimate {
  distance_km: number;
  duration_minutes: number;
  pickup_coords: AddressCoordinates | null;
  drop_coords: AddressCoordinates | null;
  polyline?: [number, number][];
  source: 'osrm' | 'straight_line' | 'unavailable';
}

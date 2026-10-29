export type TripStatus = 'unassigned' | 'assigned' | 'ongoing' | 'closed' | 'completed' | 'cancelled';

export interface TripExpense {
  id: number;
  trip_id: number;
  expense_type: string;
  amount: number;
  description?: string | null;
  receipt_url?: string | null;
  created_at?: string;
}

export interface Trip {
  id: number;
  trip_number?: string;
  order_id: number;
  driver_id?: number | null;
  notes?: string;
  trip_amount: number;
  start_time?: string | null;
  end_time?: string | null;
  start_selfie_url?: string | null;
  closure_selfie_url?: string | null;
  eta?: string | null;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  status: TripStatus;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_license_number?: string | null;
  driver_license_expiry?: string | null;
  driver_address?: string | null;
  driver_snapshot?: Record<string, any> | null;
  // Joined fields from orders & companies
  order_number?: string | null;
  pickup_location?: string | null;
  drop_location?: string | null;
  scheduled_at?: string | null;
  requested_date?: string | null;
  requested_time?: string | null;
  vehicle_type?: string | null;
  passenger_count?: number | null;
  contact_person?: string | null;
  contact_phone?: string | null;
  receiver_phone?: string | null;
  order_notes?: string | null;
  company_id?: number | null;
  company_name?: string | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_address?: string | null;
  driver_share_percent?: number | null;
  company_share_percent?: number | null;
  driver_share_amount?: number | null;
  company_share_amount?: number | null;
  company_snapshot?: Record<string, any> | null;
  expenses?: TripExpense[];
  created_at?: string;
  updated_at?: string;
}

export interface TripsResponse {
  message?: string;
  data: Trip[];
}

export interface TripDetailResponse {
  message?: string;
  data: Trip;
}

export interface StartTripPayload {
  start_selfie_url?: string;
}

export interface CloseTripPayload {
  otp: string;
  closure_selfie_url?: string;
  expenses_confirmed?: boolean;
}

export interface AddExpensePayload {
  expense_type: 'toll' | 'parking' | 'fuel' | 'other';
  amount: number;
  description?: string;
  receipt_url?: string;
}

export interface RouteEstimate {
  pickup_resolved: string;
  drop_resolved: string;
  distance_km: number;
  duration_minutes: number;
  duration_formatted: string;
  source: 'osrm' | 'haversine_fallback';
  cached: boolean;
  pickup_coords?: { lat: number; lon: number } | null;
  drop_coords?: { lat: number; lon: number } | null;
  polyline?: [number, number][];
}

export interface RouteEstimateResponse {
  success: boolean;
  message?: string;
  data: RouteEstimate;
}

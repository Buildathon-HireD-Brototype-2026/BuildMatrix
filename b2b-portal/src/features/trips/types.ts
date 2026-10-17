export type TripStatus =
  | 'unassigned'
  | 'assigned'
  | 'ongoing'
  | 'completed'
  | 'cancelled'
  | string;

export interface CompanyTrip {
  id: number | string;
  trip_number?: string | null;
  order_id: number;
  order_number?: string | null;
  company_id?: number | null;
  company_name?: string | null;
  driver_id?: number | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_license_number?: string | null;
  notes?: string | null;
  trip_amount?: number | string | null;
  driver_share_percent?: number | null;
  company_share_percent?: number | null;
  driver_share_amount?: number | null;
  company_share_amount?: number | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_address?: string | null;
  company_snapshot?: Record<string, any> | null;
  status: TripStatus;
  pickup_location?: string | null;
  drop_location?: string | null;
  scheduled_at?: string | null;
  requested_date?: string | null;
  requested_time?: string | null;
  vehicle_type?: string | null;
  passenger_count?: number | null;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  eta?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  start_selfie_url?: string | null;
  closure_selfie_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

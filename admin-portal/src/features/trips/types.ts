export type TripStatus =
  | 'unassigned'
  | 'assigned'
  | 'ongoing'
  | 'completed'
  | 'cancelled'
  | 'ON_TIME'
  | 'AT_RISK'
  | 'DELAYED'
  | 'COMPLETED'
  | 'SCHEDULED'
  | 'UNASSIGNED';

export interface AdminTrip {
  id: number | string;
  trip_number?: string | null;
  tripNumber?: string;
  order_id?: number;
  orderId?: string;
  order_number?: string | null;
  driver_id?: number | null;
  notes?: string | null;
  trip_amount?: number;
  driver_share_percent?: number | null;
  company_share_percent?: number | null;
  driver_share_amount?: number | null;
  company_share_amount?: number | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_address?: string | null;
  company_snapshot?: Record<string, any> | null;
  status: TripStatus;
  start_time?: string | null;
  startTime?: string;
  end_time?: string | null;
  completedTime?: string;
  start_selfie_url?: string | null;
  closure_selfie_url?: string | null;
  eta?: string | null;
  progressPercent?: number;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  driver_name?: string | null;
  driverName?: string;
  driver_phone?: string | null;
  driver_license_number?: string | null;
  driver_license_expiry?: string | null;
  driver_address?: string | null;
  driver_snapshot?: Record<string, any> | null;
  driverAvatar?: string;
  // Joined from orders & companies
  pickup_location?: string | null;
  drop_location?: string | null;
  origin?: string;
  destination?: string;
  scheduled_at?: string | null;
  requested_date?: string | null;
  requested_time?: string | null;
  vehicle_type?: string | null;
  passenger_count?: number | null;
  company_id?: number | null;
  company_name?: string | null;
  companyName?: string;
  created_at?: string;
  updated_at?: string;
}

export type Trip = AdminTrip;

export interface TripQueryParams {
  status?: 'all' | TripStatus;
  search?: string;
  sort?: 'recent' | 'departure' | 'amount';
}

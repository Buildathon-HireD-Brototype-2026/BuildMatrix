export type TripStatus =
  | 'unassigned'
  | 'assigned'
  | 'ongoing'
  | 'closed'
  | 'completed'
  | 'cancelled'
  | 'ON_TIME'
  | 'AT_RISK'
  | 'DELAYED'
  | 'COMPLETED'
  | 'SCHEDULED'
  | 'UNASSIGNED';

export interface TripExpense {
  id: number;
  trip_id: number;
  expense_type: string;
  amount: number | string;
  description?: string | null;
  receipt_url?: string | null;
  created_at: string;
}

export interface CompanySnapshot {
  company_id: number;
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  driver_share_percent: number;
  company_share_percent: number;
  total_trip_amount: number;
  driver_share_amount: number;
  company_share_amount: number;
  snapshot_at: string;
}

export interface AdminTrip {
  id: number | string;
  trip_number?: string | null;
  tripNumber?: string;
  order_id?: number;
  orderId?: string;
  order_number?: string | null;
  driver_id?: number | null;
  notes?: string | null;
  trip_amount?: number | string;
  driver_share_percent?: number | string | null;
  platform_share_percent?: number | string | null;
  company_share_percent?: number | string | null;
  driver_share_amount?: number | string | null;
  platform_share_amount?: number | string | null;
  company_share_amount?: number | string | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_address?: string | null;
  company_snapshot?: CompanySnapshot | Record<string, any> | null;
  status: TripStatus;
  start_time?: string | null;
  startTime?: string;
  end_time?: string | null;
  completedTime?: string;
  start_selfie_url?: string | null;
  closure_selfie_url?: string | null;
  closing_otp?: string | null;
  eta?: string | null;
  progressPercent?: number;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | string | null;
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
  contact_person?: string | null;
  contact_phone?: string | null;
  receiver_phone?: string | null;
  order_notes?: string | null;
  company_id?: number | null;
  company_name?: string | null;
  companyName?: string;
  expenses?: TripExpense[];
  created_at?: string;
  updated_at?: string;
}

export type Trip = AdminTrip;

export interface TripQueryParams {
  status?: 'all' | TripStatus;
  search?: string;
  sort?: 'recent' | 'departure' | 'amount';
}

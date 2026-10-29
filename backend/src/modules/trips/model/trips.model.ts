export interface TripExpense {
  id: number;
  trip_id: number;
  expense_type: string;
  amount: number;
  description?: string | null;
  receipt_url?: string | null;
  created_at: Date | string;
}

export interface CompanySnapshot {
  company_id: number;
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  driver_share_percent: number;
  platform_share_percent?: number;
  company_share_percent: number;
  total_trip_amount: number;
  driver_share_amount: number;
  platform_share_amount?: number;
  company_share_amount: number;
  snapshot_at: string;
}

export interface Trip {
  id: number;
  trip_number?: string;
  order_id: number;
  driver_id?: number | null;
  notes?: string;
  trip_amount: number;
  driver_share_percent?: number | null;
  platform_share_percent?: number | null;
  company_share_percent?: number | null;
  driver_share_amount?: number | null;
  platform_share_amount?: number | null;
  company_share_amount?: number | null;
  start_time?: Date;
  end_time?: Date;
  start_selfie_url?: string | null;
  closure_selfie_url?: string | null;
  closing_otp?: string | null;
  eta?: Date | string | null;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  status: 'unassigned' | 'assigned' | 'ongoing' | 'closed' | 'completed' | 'cancelled';
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_license_number?: string | null;
  driver_license_expiry?: Date | string | null;
  driver_address?: string | null;
  driver_snapshot?: Record<string, any> | null;
  company_name?: string | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_address?: string | null;
  company_snapshot?: CompanySnapshot | Record<string, any> | null;
  // Joined fields from orders & companies
  order_number?: string | null;
  pickup_location?: string | null;
  drop_location?: string | null;
  scheduled_at?: Date | string | null;
  requested_date?: Date | string | null;
  requested_time?: string | null;
  vehicle_type?: string | null;
  passenger_count?: number | null;
  contact_person?: string | null;
  contact_phone?: string | null;
  receiver_phone?: string | null;
  order_notes?: string | null;
  company_id?: number | null;
  expenses?: TripExpense[];
  created_at: Date;
  updated_at: Date;
}

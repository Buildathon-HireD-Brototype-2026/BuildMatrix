export interface TripExpense {
  id: number;
  trip_id: number;
  expense_type: string;
  amount: number;
  description?: string | null;
  receipt_url?: string | null;
  created_at: Date | string;
}

export interface Trip {
  id: number;
  trip_number?: string;
  order_id: number;
  driver_id?: number | null;
  notes?: string;
  trip_amount: number;
  start_time?: Date;
  end_time?: Date;
  start_selfie_url?: string | null;
  closure_selfie_url?: string | null;
  eta?: Date | string | null;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  status: 'unassigned' | 'assigned' | 'ongoing' | 'completed' | 'cancelled';
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_license_number?: string | null;
  driver_license_expiry?: Date | string | null;
  driver_address?: string | null;
  driver_snapshot?: Record<string, any> | null;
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
  company_name?: string | null;
  company_phone?: string | null;
  expenses?: TripExpense[];
  created_at: Date;
  updated_at: Date;
}

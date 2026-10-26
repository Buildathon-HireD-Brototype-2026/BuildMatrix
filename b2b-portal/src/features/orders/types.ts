export interface OrderValues {
  pickup_location: string;
  drop_location: string;
  requested_date: string;
  requested_time: string;
  vehicle_type: string;
  passenger_count?: number | string;
  contact_person: string;
  contact_phone: string;
  receiver_phone?: string;
  notes: string;
}

export type OrderFieldErrors = Partial<Record<keyof OrderValues, string>>;

export interface CreateCompanyOrderRequest {
  pickup_location: string;
  drop_location: string;
  scheduled_at: string;
  requested_date?: string;
  requested_time?: string;
  vehicle_type?: string;
  passenger_count?: number;
  contact_person?: string;
  contact_phone?: string;
  receiver_phone?: string;
  notes?: string;
  estimated_distance_km?: number;
  estimated_duration_minutes?: number;
}

export interface CompanyOrder {
  id: number;
  order_number?: string | null;
  company_id: number;
  pickup_location: string;
  drop_location: string;
  requested_date: string;
  requested_time: string;
  scheduled_at?: string | null;
  vehicle_type?: string | null;
  passenger_count?: number | null;
  contact_person?: string | null;
  contact_phone?: string | null;
  receiver_phone?: string | null;
  notes?: string | null;
  source?: 'portal' | 'admin' | null;
  status: 'received' | 'accepted' | 'rejected' | 'cancelled';
  rejection_reason?: string | null;
  estimated_amount?: number | null;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  trip_id?: number | null;
  trip_number?: string | null;
  trip_status?: string | null;
  closing_otp?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CompanyOrderList {
  orders: CompanyOrder[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

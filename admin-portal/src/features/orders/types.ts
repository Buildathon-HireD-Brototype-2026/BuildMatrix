export type OrderSource = 'portal' | 'admin';

export type OrderStatus =
  | 'received'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'PENDING'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DELAYED';

export interface AdminOrder {
  id: number;
  order_number?: string | null;
  company_id: number;
  company_name?: string;
  company_email?: string;
  company_phone?: string;
  pickup_location: string;
  drop_location: string;
  requested_date: string;
  requested_time: string;
  scheduled_at?: string | null;
  vehicle_type?: string | null;
  passenger_count: number;
  estimated_amount?: number | null;
  estimated_duration_minutes?: number | null;
  estimated_distance_km?: number | null;
  contact_person?: string | null;
  contact_phone?: string | null;
  receiver_phone?: string | null;
  notes?: string | null;
  source?: OrderSource;
  status: OrderStatus;
  rejection_reason?: string | null;
  rejected_by?: number | null;
  rejected_at?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: number | null;
  cancellation_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export type Order = AdminOrder;

export interface AcceptOrderPayload {
  driver_id?: number | null;
  trip_amount?: number;
  notes?: string;
  estimated_duration_minutes?: number;
  pickup_location?: string;
  drop_location?: string;
  estimated_distance_km?: number;
}

export interface RejectOrderPayload {
  rejection_reason: string;
}

export interface OrderQueryParams {
  status?: 'all' | OrderStatus;
  source?: 'all' | OrderSource;
  search?: string;
  /** 'pickup_time' (default) | 'recently_created' */
  sort?: 'pickup_time' | 'recently_created';
}

export interface CreateManualOrderPayload {
  company_id: number;
  pickup_location: string;
  drop_location: string;
  requested_date: string;
  requested_time: string;
  scheduled_at?: string;
  vehicle_type?: string;
  passenger_count?: number;
  estimated_amount?: number;
  estimated_duration_minutes?: number;
  estimated_distance_km?: number;
  contact_person?: string;
  contact_phone?: string;
  receiver_phone?: string;
  notes?: string;
  source?: OrderSource;
}


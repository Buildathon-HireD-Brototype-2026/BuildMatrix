export interface Order {
  id: number;
  company_id: number;
  pickup_location: string;
  drop_location: string;
  requested_date: Date | string;
  requested_time: string;
  scheduled_at?: Date | string | null;
  vehicle_type?: string;
  passenger_count: number;
  estimated_amount?: number;
  estimated_duration_minutes?: number;
  estimated_distance_km?: number;
  contact_person?: string;
  contact_phone?: string;
  receiver_phone?: string;
  notes?: string | null;
  status: 'received' | 'accepted' | 'rejected' | 'cancelled';
  rejection_reason?: string;
  rejected_by?: number;
  rejected_at?: Date | string;
  cancelled_at?: Date | string | null;
  cancelled_by?: number | null;
  company_name?: string;
  company_email?: string;
  company_phone?: string;
  created_at: Date | string;
  updated_at: Date | string;
}

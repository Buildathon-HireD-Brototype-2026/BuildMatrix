export interface Trip {
  id: number;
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
  created_at: Date;
  updated_at: Date;
}

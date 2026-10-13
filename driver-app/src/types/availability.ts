export type AvailabilityStatus = 'available' | 'booked' | 'unavailable' | 'leave';

export interface DriverAvailabilitySlot {
  id: number;
  driver_id: number;
  date: string; // 'YYYY-MM-DD'
  start_time: string; // 'HH:mm' or 'HH:mm:ss'
  end_time: string; // 'HH:mm' or 'HH:mm:ss'
  status: AvailabilityStatus;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateAvailabilityPayload {
  date: string;
  start_time: string;
  end_time: string;
  status?: AvailabilityStatus;
  notes?: string;
}

export interface UpdateAvailabilityPayload {
  date?: string;
  start_time?: string;
  end_time?: string;
  status?: AvailabilityStatus;
  notes?: string;
}

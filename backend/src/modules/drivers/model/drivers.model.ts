export type LicenseTypeOption = 'bike' | 'car' | 'heavy_vehicle' | 'three_wheeler';

export interface Driver {
  id: number;
  user_id: number;
  date_of_birth?: Date | string;
  license_number?: string;
  license_expiry?: Date | string;
  license_types: LicenseTypeOption[];
  status: 'active' | 'inactive' | 'blocked' | 'pending';
  created_at: Date | string;
  updated_at: Date | string;
}

export interface DriverDocument {
  id: number;
  driver_id: number;
  document_type: 'license' | 'identity' | 'selfie';
  document_url: string;
  original_filename?: string;
  stored_filename?: string;
  mime_type?: string;
  file_size?: number;
  expiry_date?: Date | string;
  verification_status: 'pending' | 'verified' | 'rejected';
  created_at: Date | string;
  updated_at: Date | string;
}

export type AvailabilityStatus = 'available' | 'booked' | 'unavailable' | 'leave';

export interface DriverAvailability {
  id: number;
  driver_id: number;
  date: string;
  start_time: string;
  end_time: string;
  status: AvailabilityStatus;
  notes?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}


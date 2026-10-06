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
  document_type: 'license' | 'identity';
  document_url: string;
  expiry_date?: Date | string;
  verification_status: 'pending' | 'verified' | 'rejected';
  created_at: Date | string;
  updated_at: Date | string;
}

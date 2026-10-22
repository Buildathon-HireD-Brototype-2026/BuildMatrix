export type DriverLicenseType = 'bike' | 'car' | 'heavy_vehicle' | 'three_wheeler';

export interface DriverProfile {
  user_id: number;
  name: string;
  email: string;
  phone: string | null;
  user_status: string;
  driver_id: number;
  date_of_birth: string | null;
  license_number: string | null;
  license_expiry: string | null;
  license_types: DriverLicenseType[];
  driver_status: string;
  kyc_status?: string;
  rejection_reason?: string | null;
  driver_created_at?: string;
}

export interface DriverProfileResponse {
  success: boolean;
  message: string;
  data: DriverProfile;
}

export interface UpdateDriverProfilePayload {
  name?: string;
  date_of_birth?: string;
  license_number?: string;
  license_expiry?: string;
  license_types?: DriverLicenseType[];
}

export interface UpdateDriverProfileResponse {
  success: boolean;
  message: string;
  data: DriverProfile;
}

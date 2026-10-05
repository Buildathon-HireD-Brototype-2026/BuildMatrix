export type DriverStatus = 'ACTIVE' | 'ON_DUTY' | 'OFF_DUTY' | 'IN_TRANSIT' | 'SUSPENDED';

export interface Driver {
  id: string;
  name: string;
  phone: string;
  email?: string;
  licenseNumber: string;
  status: DriverStatus;
  currentVehicleId?: string;
  rating?: number;
  totalTrips?: number;
}

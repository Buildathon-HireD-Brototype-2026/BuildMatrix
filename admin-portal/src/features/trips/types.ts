export type TripStatus =
  | 'ON_TIME'
  | 'AT_RISK'
  | 'DELAYED'
  | 'COMPLETED'
  | 'SCHEDULED'
  | 'UNASSIGNED';

export interface Trip {
  id: string;
  tripNumber: string;
  orderId?: string;
  companyName: string;
  origin: string;
  destination: string;
  driverName: string;
  driverAvatar?: string;
  status: TripStatus;
  eta: string;
  progressPercent: number;
  startTime?: string;
  completedTime?: string;
}

export type TripStatus = 'unassigned' | 'assigned' | 'ongoing' | 'closed' | 'completed' | 'cancelled';

export interface TripCloseResult {
  tripId: number;
  status: string;
  driverAmount: number;
  companyAmount: number;
}

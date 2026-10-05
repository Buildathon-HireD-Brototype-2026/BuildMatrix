export type TripStatus = 'assigned' | 'ongoing' | 'completed' | 'cancelled';
export interface TripCloseResult {
    tripId: number;
    status: string;
    driverAmount: number;
    companyAmount: number;
}

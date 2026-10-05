export type OrderStatus = 'received' | 'accepted' | 'rejected' | 'cancelled';
export interface OrderAcceptPayload {
    orderId: number;
    driverId: number;
    tripAmount: number;
    notes?: string;
}

export type OrderStatus = 'received' | 'accepted' | 'rejected' | 'cancelled';
export type OrderSource = 'portal' | 'admin';

export interface OrderAcceptPayload {
  orderId: number;
  driverId: number;
  tripAmount: number;
  notes?: string;
}

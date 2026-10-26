export type OrderStatus =
  | 'PENDING'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DELAYED';

export interface Order {
  id: string;
  orderNumber: string;
  companyId: string;
  companyName: string;
  pickupLocation: string;
  dropoffLocation: string;
  pickupTime: string;
  status: OrderStatus;
  amount: number;
  assignedDriverId?: string;
  assignedDriverName?: string;
  createdAt: string;
}

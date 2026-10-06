export interface Expense {
  id: string;
  tripId?: string;
  driverId?: string;
  driverName?: string;
  category: 'FUEL' | 'TOLL' | 'MAINTENANCE' | 'OTHER';
  amount: number;
  date: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REIMBURSED';
  receiptUrl?: string;
}

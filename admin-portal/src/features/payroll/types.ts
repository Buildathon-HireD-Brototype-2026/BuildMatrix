export interface PayrollRecord {
  id: string;
  driverId: string;
  driverName: string;
  periodStart: string;
  periodEnd: string;
  grossAmount: number;
  deductions: number;
  netAmount: number;
  status: 'DRAFT' | 'PROCESSING' | 'PAID';
  paymentDate?: string;
}

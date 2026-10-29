export type PayrollPayoutStatus = 'credited' | 'pending' | 'processed';
export type PayrollPaymentStatus = 'pending' | 'paid';

export interface PayrollRecord {
  id: number;
  trip_id: number;
  driver_id: number;
  company_id: number;
  trip_amount: number | string;
  applied_rate: number | string;
  driver_amount: number | string;
  platform_amount?: number | string | null;
  company_amount?: number | string | null;
  total_amount: number | string;
  payment_status: PayrollPaymentStatus;
  payout_status: PayrollPayoutStatus;
  created_at: string;
  updated_at: string;

  // Enriched contextual properties
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_email?: string | null;
  driver_license_number?: string | null;
  trip_number?: string | null;
  trip_status?: string | null;
  company_name?: string | null;
  order_id?: number | null;
  order_number?: string | null;
  pickup_location?: string | null;
  drop_location?: string | null;
}

export interface PayrollMetrics {
  totalRecords: number;
  totalTripVolume: number;
  totalDriverPayouts: number;
  totalPlatformShare: number;
  creditedCount: number;
  pendingCount: number;
}

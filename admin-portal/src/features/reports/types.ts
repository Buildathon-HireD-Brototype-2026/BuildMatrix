export type ReportTab =
  | 'billing-issues'
  | 'driver-delays'
  | 'company-performance'
  | 'driver-payouts'
  | 'trips'
  | 'orders'
  | 'driver-work';

export type DateRangePreset = 'all' | 'today' | 'this_week' | 'this_month' | 'custom';
export type TripFilterMode = 'live' | 'daily' | 'monthly' | 'all';

export interface ReportFilterParams {
  startDate?: string;
  endDate?: string;
  companyId?: string;
  driverId?: string;
  status?: string;
  source?: 'portal' | 'admin';
  filter?: TripFilterMode;
}

export interface BillingIssueReportItem {
  trip_id: number;
  trip_number: string;
  trip_count?: number;
  trip_numbers?: string[];
  company_name: string;
  company_id: number;
  trip_amount: number;
  billed_amount: number;
  discrepancy_amount: number;
  discrepancy_reason: string;
  status: string;
  invoice_number?: string | null;
  created_at?: string;
}

export interface DriverDelayReportItem {
  driver_id: number;
  driver_name: string;
  driver_phone: string;
  assigned_trips: number;
  delayed_trips: number;
  avg_delay_minutes: number;
  on_time_percentage: number;
}

export interface CompanyPerformanceReportItem {
  company_id: number;
  company_name: string;
  total_orders: number;
  accepted_percentage: number;
  closed_trips: number;
  on_time_fulfillment_percentage: number;
  total_spend: number;
}

export interface DriverPayoutReportItem {
  driver_id: number;
  driver_name: string;
  driver_phone: string;
  closed_trips: number;
  total_earned: number;
  pending_payouts: number;
  credited_payouts: number;
  wallet_balance: number;
}

export interface TripReportItem {
  trip_id: number;
  trip_number: string;
  company_name: string;
  driver_name: string;
  route: string;
  pickup_location: string;
  drop_location: string;
  trip_amount: number;
  status: string;
  start_time: string | null;
  end_time: string | null;
  created_at: string;
  duration_minutes: number | null;
  distance_km: number;
}

export interface OrderReportItem {
  order_id: number;
  order_number: string;
  company_name: string;
  company_id: number;
  source: 'portal' | 'admin';
  pickup_location: string;
  drop_location: string;
  requested_date: string;
  requested_time: string;
  vehicle_type: string;
  passenger_count: number;
  estimated_amount: number;
  status: string;
  rejection_reason: string | null;
  trip_number: string | null;
  trip_status?: string | null;
  created_at: string;
}

export interface DriverWorkReportItem {
  driver_id: number;
  driver_name: string;
  driver_phone: string;
  trips_completed: number;
  total_fares: number;
  total_distance_km: number;
  active_days: number;
  total_hours_online: number;
  total_driver_earnings: number;
}

export interface ReportMetric {
  id: string;
  name: string;
  category: 'OPERATIONS' | 'FINANCIAL' | 'FLEET' | 'SLA';
  value: number;
  period: string;
}

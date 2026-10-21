export interface PayrollRecord {
  id: number;
  trip_id: number;
  driver_id: number;
  company_id: number;
  trip_amount: number;
  applied_rate: number;
  driver_amount: number;
  platform_amount?: number;
  company_amount: number;
  total_amount: number;
  payment_status: 'pending' | 'paid';
  payout_status: 'pending' | 'credited' | 'processed';
  created_at: Date;
  updated_at: Date;
}

export interface Payroll {
  id: number;
  company_id: number;
  employee_id: number;
  basic_salary: number;
  allowances: number;
  deductions: number;
  net_salary: number;
  payroll_month: string;
  payment_status: 'pending' | 'paid' | 'failed';
  payment_date?: Date | null;
  created_at: Date;
  updated_at: Date;
}

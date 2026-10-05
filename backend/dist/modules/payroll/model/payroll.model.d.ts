export interface PayrollRecord {
    id: number;
    trip_id: number;
    driver_id: number;
    company_id: number;
    trip_amount: number;
    applied_rate: number;
    driver_amount: number;
    company_amount: number;
    total_amount: number;
    payment_status: 'pending' | 'paid';
    payout_status: 'pending' | 'credited' | 'processed';
    created_at: Date;
    updated_at: Date;
}

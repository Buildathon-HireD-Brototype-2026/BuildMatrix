export interface Order {
    id: number;
    company_id: number;
    pickup_location: string;
    drop_location: string;
    requested_date: Date | string;
    requested_time: string;
    vehicle_type?: string;
    passenger_count: number;
    estimated_amount?: number;
    status: 'received' | 'accepted' | 'rejected' | 'cancelled';
    rejection_reason?: string;
    created_at: Date | string;
    updated_at: Date | string;
}

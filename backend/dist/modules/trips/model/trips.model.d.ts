export interface Trip {
    id: number;
    order_id: number;
    driver_id: number;
    notes?: string;
    trip_amount: number;
    start_time?: Date;
    end_time?: Date;
    status: 'assigned' | 'ongoing' | 'completed' | 'cancelled';
    created_at: Date;
    updated_at: Date;
}

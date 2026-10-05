export declare class CreateOrderDto {
    company_id: number;
    pickup_location: string;
    drop_location: string;
    requested_date: string;
    requested_time: string;
    vehicle_type?: string;
    passenger_count?: number;
    estimated_amount?: number;
}
export declare class AcceptOrderDto {
    driver_id: number;
    trip_amount: number;
    notes?: string;
}
export declare class RejectOrderDto {
    rejection_reason: string;
}

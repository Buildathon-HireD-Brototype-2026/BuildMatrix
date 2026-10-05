export interface Otp {
    id: number;
    user_id?: number | null;
    trip_id?: number | null;
    otp_code: string;
    purpose: 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';
    status: 'pending' | 'verified' | 'expired';
    attempts: number;
    expires_at: Date;
    created_at: Date;
    verified_at?: Date | null;
}

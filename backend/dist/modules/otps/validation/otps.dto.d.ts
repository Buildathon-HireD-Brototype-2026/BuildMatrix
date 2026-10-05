export declare class GenerateOtpDto {
    purpose: 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';
    user_id?: number;
    trip_id?: number;
}
export declare class VerifyOtpDto {
    purpose: 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';
    otp_code: string;
    user_id?: number;
    trip_id?: number;
}

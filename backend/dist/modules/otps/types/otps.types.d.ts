export type OtpPurpose = 'trip_close' | 'trip_start' | 'driver_login' | 'phone_verification';
export type OtpStatus = 'pending' | 'verified' | 'expired';
export interface VerifyOtpResult {
    valid: boolean;
    message: string;
}

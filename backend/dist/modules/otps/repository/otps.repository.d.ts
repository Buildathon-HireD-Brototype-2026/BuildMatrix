import { Otp } from '../model/otps.model';
export declare class OtpsRepository {
    createOtp(otpCode: string, purpose: string, userId?: number, tripId?: number, expiryMinutes?: number): Promise<Otp>;
    findActiveOtp(purpose: string, userId?: number, tripId?: number): Promise<Otp | null>;
    incrementAttempts(id: number): Promise<void>;
    markVerified(id: number): Promise<void>;
    markExpired(id: number): Promise<void>;
}

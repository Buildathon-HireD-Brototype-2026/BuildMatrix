import { OtpsService } from '../service/otps.service';
import { GenerateOtpDto, VerifyOtpDto } from '../validation/otps.dto';
export declare class OtpsController {
    private readonly otpsService;
    constructor(otpsService: OtpsService);
    generateOtp(dto: GenerateOtpDto): Promise<{
        message: "OTP sent successfully";
        data: import("../model/otps.model").Otp;
    }>;
    verifyOtp(dto: VerifyOtpDto): Promise<{
        message: "OTP verified successfully";
        data: {
            success: boolean;
            message: string;
        };
    }>;
}

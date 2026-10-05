import { OtpsRepository } from '../repository/otps.repository';
import { GenerateOtpDto, VerifyOtpDto } from '../validation/otps.dto';
import { Otp } from '../model/otps.model';
export declare class OtpsService {
    private readonly otpsRepository;
    constructor(otpsRepository: OtpsRepository);
    generateOtp(dto: GenerateOtpDto): Promise<Otp>;
    verifyOtp(dto: VerifyOtpDto): Promise<{
        success: boolean;
        message: string;
    }>;
}

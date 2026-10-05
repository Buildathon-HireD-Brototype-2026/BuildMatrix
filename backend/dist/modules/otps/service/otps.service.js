"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OtpsService = void 0;
const common_1 = require("@nestjs/common");
const otps_repository_1 = require("../repository/otps.repository");
const otp_util_1 = require("../../../shared/utils/otp.util");
const messages_1 = require("../../../shared/constants/messages");
let OtpsService = class OtpsService {
    constructor(otpsRepository) {
        this.otpsRepository = otpsRepository;
    }
    async generateOtp(dto) {
        const code = otp_util_1.OtpUtil.generateNumericOtp(6);
        return this.otpsRepository.createOtp(code, dto.purpose, dto.user_id, dto.trip_id);
    }
    async verifyOtp(dto) {
        const otp = await this.otpsRepository.findActiveOtp(dto.purpose, dto.user_id, dto.trip_id);
        if (!otp) {
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.OTP_EXPIRED,
                message: messages_1.MESSAGES.OTP.EXPIRED,
            });
        }
        if (otp.attempts >= 3) {
            await this.otpsRepository.markExpired(otp.id);
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.OTP_MAX_ATTEMPTS_EXCEEDED,
                message: messages_1.MESSAGES.OTP.MAX_ATTEMPTS,
            });
        }
        if (otp.otp_code !== dto.otp_code) {
            await this.otpsRepository.incrementAttempts(otp.id);
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.INVALID_OTP,
                message: messages_1.MESSAGES.OTP.INVALID,
            });
        }
        await this.otpsRepository.markVerified(otp.id);
        return {
            success: true,
            message: messages_1.MESSAGES.OTP.VERIFIED,
        };
    }
};
exports.OtpsService = OtpsService;
exports.OtpsService = OtpsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [otps_repository_1.OtpsRepository])
], OtpsService);
//# sourceMappingURL=otps.service.js.map
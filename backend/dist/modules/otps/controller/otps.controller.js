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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OtpsController = void 0;
const common_1 = require("@nestjs/common");
const otps_service_1 = require("../service/otps.service");
const otps_dto_1 = require("../validation/otps.dto");
const messages_1 = require("../../../shared/constants/messages");
const otps_routes_1 = require("../routes/otps.routes");
let OtpsController = class OtpsController {
    constructor(otpsService) {
        this.otpsService = otpsService;
    }
    async generateOtp(dto) {
        const data = await this.otpsService.generateOtp(dto);
        return {
            message: messages_1.MESSAGES.OTP.GENERATED,
            data,
        };
    }
    async verifyOtp(dto) {
        const data = await this.otpsService.verifyOtp(dto);
        return {
            message: messages_1.MESSAGES.OTP.VERIFIED,
            data,
        };
    }
};
exports.OtpsController = OtpsController;
__decorate([
    (0, common_1.Post)(otps_routes_1.OTPS_ROUTES.GENERATE),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [otps_dto_1.GenerateOtpDto]),
    __metadata("design:returntype", Promise)
], OtpsController.prototype, "generateOtp", null);
__decorate([
    (0, common_1.Post)(otps_routes_1.OTPS_ROUTES.VERIFY),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [otps_dto_1.VerifyOtpDto]),
    __metadata("design:returntype", Promise)
], OtpsController.prototype, "verifyOtp", null);
exports.OtpsController = OtpsController = __decorate([
    (0, common_1.Controller)(otps_routes_1.OTPS_ROUTES.ROOT),
    __metadata("design:paramtypes", [otps_service_1.OtpsService])
], OtpsController);
//# sourceMappingURL=otps.controller.js.map
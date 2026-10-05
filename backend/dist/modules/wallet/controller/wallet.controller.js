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
exports.WalletController = void 0;
const common_1 = require("@nestjs/common");
const wallet_service_1 = require("../service/wallet.service");
const wallet_dto_1 = require("../validation/wallet.dto");
const jwt_auth_guard_1 = require("../../../shared/guards/jwt-auth.guard");
const messages_1 = require("../../../shared/constants/messages");
const wallet_routes_1 = require("../routes/wallet.routes");
let WalletController = class WalletController {
    constructor(walletService) {
        this.walletService = walletService;
    }
    async getDriverWallet(driverId) {
        const data = await this.walletService.getDriverWallet(driverId);
        return {
            message: messages_1.MESSAGES.WALLET.BALANCE_RETRIEVED,
            data,
        };
    }
    async creditWallet(dto) {
        const data = await this.walletService.creditWallet(dto);
        return {
            message: messages_1.MESSAGES.WALLET.CREDITED,
            data,
        };
    }
    async debitWallet(dto) {
        const data = await this.walletService.debitWallet(dto);
        return {
            message: messages_1.MESSAGES.WALLET.DEBITED,
            data,
        };
    }
};
exports.WalletController = WalletController;
__decorate([
    (0, common_1.Get)(wallet_routes_1.WALLET_ROUTES.DRIVER_WALLET),
    __param(0, (0, common_1.Param)('driverId', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "getDriverWallet", null);
__decorate([
    (0, common_1.Post)(wallet_routes_1.WALLET_ROUTES.CREDIT),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [wallet_dto_1.CreditWalletDto]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "creditWallet", null);
__decorate([
    (0, common_1.Post)(wallet_routes_1.WALLET_ROUTES.DEBIT),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [wallet_dto_1.DebitWalletDto]),
    __metadata("design:returntype", Promise)
], WalletController.prototype, "debitWallet", null);
exports.WalletController = WalletController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)(wallet_routes_1.WALLET_ROUTES.ROOT),
    __metadata("design:paramtypes", [wallet_service_1.WalletService])
], WalletController);
//# sourceMappingURL=wallet.controller.js.map
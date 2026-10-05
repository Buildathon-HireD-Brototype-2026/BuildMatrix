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
exports.WalletService = void 0;
const common_1 = require("@nestjs/common");
const wallet_repository_1 = require("../repository/wallet.repository");
const messages_1 = require("../../../shared/constants/messages");
let WalletService = class WalletService {
    constructor(walletRepository) {
        this.walletRepository = walletRepository;
    }
    async getDriverWallet(driverId) {
        const wallet = await this.walletRepository.findByDriverId(driverId);
        const transactions = await this.walletRepository.findTransactions(wallet.id);
        return { wallet, transactions };
    }
    async creditWallet(dto) {
        const wallet = await this.walletRepository.findByDriverId(dto.driver_id);
        return this.walletRepository.addTransaction(wallet.id, 'credit', dto.amount, dto.description || 'Wallet credit', dto.trip_id);
    }
    async debitWallet(dto) {
        const wallet = await this.walletRepository.findByDriverId(dto.driver_id);
        if (wallet.balance < dto.amount) {
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.INSUFFICIENT_WALLETS,
                message: messages_1.MESSAGES.WALLET.INSUFFICIENT_FUNDS,
            });
        }
        return this.walletRepository.addTransaction(wallet.id, 'debit', dto.amount, dto.description || 'Wallet debit withdrawal');
    }
};
exports.WalletService = WalletService;
exports.WalletService = WalletService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [wallet_repository_1.WalletRepository])
], WalletService);
//# sourceMappingURL=wallet.service.js.map
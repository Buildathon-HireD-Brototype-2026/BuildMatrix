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
exports.InvoicesService = void 0;
const common_1 = require("@nestjs/common");
const invoices_repository_1 = require("../repository/invoices.repository");
const messages_1 = require("../../../shared/constants/messages");
let InvoicesService = class InvoicesService {
    constructor(invoicesRepository) {
        this.invoicesRepository = invoicesRepository;
    }
    async getAllStatements() {
        return this.invoicesRepository.findAll();
    }
    async getStatementById(id) {
        const statement = await this.invoicesRepository.findById(id);
        if (!statement) {
            throw new common_1.NotFoundException({
                code: messages_1.ERROR_CODES.NOT_FOUND,
                message: messages_1.MESSAGES.INVOICES.NOT_FOUND,
            });
        }
        return statement;
    }
    async generateInvoice(dto) {
        return this.invoicesRepository.createStatement(dto);
    }
    async verifyInvoice(statementId, adminUserId, dto) {
        const statement = await this.getStatementById(statementId);
        const existingVerifications = await this.invoicesRepository.findVerifications(statementId);
        if (existingVerifications.some((v) => v.verified_by === adminUserId)) {
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.SAME_ADMIN_VERIFICATION_DENIED,
                message: messages_1.MESSAGES.INVOICES.SAME_ADMIN_VERIFICATION_DENIED,
            });
        }
        const verification = await this.invoicesRepository.addVerification(statementId, adminUserId, dto.status, dto.comments);
        let nextStatus = statement.status;
        if (existingVerifications.length === 0) {
            nextStatus = 'pending_second_verification';
        }
        else if (existingVerifications.length === 1 && dto.status === 'approved') {
            nextStatus = 'verified';
        }
        const updatedStatement = await this.invoicesRepository.updateStatementStatus(statementId, nextStatus);
        return {
            verification,
            statement: updatedStatement || statement,
        };
    }
};
exports.InvoicesService = InvoicesService;
exports.InvoicesService = InvoicesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [invoices_repository_1.InvoicesRepository])
], InvoicesService);
//# sourceMappingURL=invoices.service.js.map
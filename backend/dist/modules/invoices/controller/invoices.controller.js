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
exports.InvoicesController = void 0;
const common_1 = require("@nestjs/common");
const invoices_service_1 = require("../service/invoices.service");
const invoices_dto_1 = require("../validation/invoices.dto");
const jwt_auth_guard_1 = require("../../../shared/guards/jwt-auth.guard");
const roles_guard_1 = require("../../../shared/guards/roles.guard");
const messages_1 = require("../../../shared/constants/messages");
const invoices_routes_1 = require("../routes/invoices.routes");
let InvoicesController = class InvoicesController {
    constructor(invoicesService) {
        this.invoicesService = invoicesService;
    }
    async getAllStatements() {
        const data = await this.invoicesService.getAllStatements();
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
    async getStatementById(id) {
        const data = await this.invoicesService.getStatementById(id);
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
    async generateInvoice(dto) {
        const data = await this.invoicesService.generateInvoice(dto);
        return {
            message: messages_1.MESSAGES.INVOICES.GENERATED,
            data,
        };
    }
    async verifyInvoice(id, req, dto) {
        const adminUserId = req.user?.sub || req.user?.id || 1;
        const data = await this.invoicesService.verifyInvoice(id, adminUserId, dto);
        const msg = data.statement.status === 'verified'
            ? messages_1.MESSAGES.INVOICES.SECOND_VERIFICATION_COMPLETE
            : messages_1.MESSAGES.INVOICES.FIRST_VERIFICATION_COMPLETE;
        return {
            message: msg,
            data,
        };
    }
};
exports.InvoicesController = InvoicesController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InvoicesController.prototype, "getAllStatements", null);
__decorate([
    (0, common_1.Get)(invoices_routes_1.INVOICES_ROUTES.BY_ID),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], InvoicesController.prototype, "getStatementById", null);
__decorate([
    (0, common_1.Post)(invoices_routes_1.INVOICES_ROUTES.GENERATE),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [invoices_dto_1.GenerateInvoiceDto]),
    __metadata("design:returntype", Promise)
], InvoicesController.prototype, "generateInvoice", null);
__decorate([
    (0, common_1.Post)(invoices_routes_1.INVOICES_ROUTES.VERIFY),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, invoices_dto_1.VerifyInvoiceDto]),
    __metadata("design:returntype", Promise)
], InvoicesController.prototype, "verifyInvoice", null);
exports.InvoicesController = InvoicesController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)(invoices_routes_1.INVOICES_ROUTES.ROOT),
    __metadata("design:paramtypes", [invoices_service_1.InvoicesService])
], InvoicesController);
//# sourceMappingURL=invoices.controller.js.map
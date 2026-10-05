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
exports.DriversController = void 0;
const common_1 = require("@nestjs/common");
const drivers_service_1 = require("../service/drivers.service");
const drivers_dto_1 = require("../validation/drivers.dto");
const jwt_auth_guard_1 = require("../../../shared/guards/jwt-auth.guard");
const roles_guard_1 = require("../../../shared/guards/roles.guard");
const messages_1 = require("../../../shared/constants/messages");
const drivers_routes_1 = require("../routes/drivers.routes");
let DriversController = class DriversController {
    constructor(driversService) {
        this.driversService = driversService;
    }
    async getAllDrivers() {
        const data = await this.driversService.getAllDrivers();
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
    async getDriverById(id) {
        const data = await this.driversService.getDriverById(id);
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
    async createDriver(dto) {
        const data = await this.driversService.createDriver(dto);
        return {
            message: messages_1.MESSAGES.DRIVERS.ONBOARDED,
            data,
        };
    }
    async uploadDocument(id, dto) {
        const data = await this.driversService.uploadDocument(id, dto);
        return {
            message: messages_1.MESSAGES.DRIVERS.DOCUMENTS_UPLOADED,
            data,
        };
    }
    async getDriverDocuments(id) {
        const data = await this.driversService.getDriverDocuments(id);
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
};
exports.DriversController = DriversController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DriversController.prototype, "getAllDrivers", null);
__decorate([
    (0, common_1.Get)(drivers_routes_1.DRIVERS_ROUTES.BY_ID),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], DriversController.prototype, "getDriverById", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [drivers_dto_1.CreateDriverProfileDto]),
    __metadata("design:returntype", Promise)
], DriversController.prototype, "createDriver", null);
__decorate([
    (0, common_1.Post)(drivers_routes_1.DRIVERS_ROUTES.DOCUMENTS),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, drivers_dto_1.UploadDocumentDto]),
    __metadata("design:returntype", Promise)
], DriversController.prototype, "uploadDocument", null);
__decorate([
    (0, common_1.Get)(drivers_routes_1.DRIVERS_ROUTES.DOCUMENTS),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], DriversController.prototype, "getDriverDocuments", null);
exports.DriversController = DriversController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)(drivers_routes_1.DRIVERS_ROUTES.ROOT),
    __metadata("design:paramtypes", [drivers_service_1.DriversService])
], DriversController);
//# sourceMappingURL=drivers.controller.js.map
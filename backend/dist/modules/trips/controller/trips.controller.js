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
exports.TripsController = void 0;
const common_1 = require("@nestjs/common");
const trips_service_1 = require("../service/trips.service");
const trips_dto_1 = require("../validation/trips.dto");
const jwt_auth_guard_1 = require("../../../shared/guards/jwt-auth.guard");
const roles_guard_1 = require("../../../shared/guards/roles.guard");
const messages_1 = require("../../../shared/constants/messages");
const trips_routes_1 = require("../routes/trips.routes");
let TripsController = class TripsController {
    constructor(tripsService) {
        this.tripsService = tripsService;
    }
    async getAllTrips() {
        const data = await this.tripsService.getAllTrips();
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
    async getTripById(id) {
        const data = await this.tripsService.getTripById(id);
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
    async createTrip(dto) {
        const data = await this.tripsService.createTrip(dto);
        return {
            message: messages_1.MESSAGES.TRIPS.CREATED,
            data,
        };
    }
    async startTrip(id) {
        const data = await this.tripsService.startTrip(id);
        return {
            message: messages_1.MESSAGES.TRIPS.STARTED,
            data,
        };
    }
    async closeTrip(id, dto) {
        const data = await this.tripsService.closeTrip(id, dto);
        return {
            message: messages_1.MESSAGES.TRIPS.CLOSED_SUCCESSFULLY,
            data,
        };
    }
};
exports.TripsController = TripsController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], TripsController.prototype, "getAllTrips", null);
__decorate([
    (0, common_1.Get)(trips_routes_1.TRIPS_ROUTES.BY_ID),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], TripsController.prototype, "getTripById", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [trips_dto_1.CreateTripDto]),
    __metadata("design:returntype", Promise)
], TripsController.prototype, "createTrip", null);
__decorate([
    (0, common_1.Post)(trips_routes_1.TRIPS_ROUTES.START),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], TripsController.prototype, "startTrip", null);
__decorate([
    (0, common_1.Post)(trips_routes_1.TRIPS_ROUTES.CLOSE),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, trips_dto_1.CloseTripDto]),
    __metadata("design:returntype", Promise)
], TripsController.prototype, "closeTrip", null);
exports.TripsController = TripsController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)(trips_routes_1.TRIPS_ROUTES.ROOT),
    __metadata("design:paramtypes", [trips_service_1.TripsService])
], TripsController);
//# sourceMappingURL=trips.controller.js.map
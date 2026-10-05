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
exports.TripsService = void 0;
const common_1 = require("@nestjs/common");
const trips_repository_1 = require("../repository/trips.repository");
const otps_service_1 = require("../../otps/service/otps.service");
const messages_1 = require("../../../shared/constants/messages");
let TripsService = class TripsService {
    constructor(tripsRepository, otpsService) {
        this.tripsRepository = tripsRepository;
        this.otpsService = otpsService;
    }
    async getAllTrips() {
        return this.tripsRepository.findAll();
    }
    async getTripById(id) {
        const trip = await this.tripsRepository.findById(id);
        if (!trip) {
            throw new common_1.NotFoundException({
                code: messages_1.ERROR_CODES.NOT_FOUND,
                message: messages_1.MESSAGES.TRIPS.NOT_FOUND,
            });
        }
        return trip;
    }
    async getDriverTrips(driverId) {
        return this.tripsRepository.findByDriverId(driverId);
    }
    async createTrip(dto) {
        return this.tripsRepository.create(dto);
    }
    async startTrip(id) {
        const trip = await this.getTripById(id);
        if (trip.status !== 'assigned') {
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.BAD_REQUEST,
                message: 'Trip cannot be started from its current status.',
            });
        }
        const started = await this.tripsRepository.startTrip(id);
        return started;
    }
    async closeTrip(id, dto) {
        const trip = await this.getTripById(id);
        if (trip.status === 'completed') {
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.TRIP_ALREADY_COMPLETED,
                message: messages_1.MESSAGES.TRIPS.ALREADY_COMPLETED,
            });
        }
        await this.otpsService.verifyOtp({
            purpose: 'trip_close',
            otp_code: dto.otp,
            trip_id: id,
        });
        const completed = await this.tripsRepository.completeTrip(id);
        return completed;
    }
};
exports.TripsService = TripsService;
exports.TripsService = TripsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [trips_repository_1.TripsRepository,
        otps_service_1.OtpsService])
], TripsService);
//# sourceMappingURL=trips.service.js.map
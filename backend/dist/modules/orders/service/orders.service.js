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
exports.OrdersService = void 0;
const common_1 = require("@nestjs/common");
const orders_repository_1 = require("../repository/orders.repository");
const messages_1 = require("../../../shared/constants/messages");
let OrdersService = class OrdersService {
    constructor(ordersRepository) {
        this.ordersRepository = ordersRepository;
    }
    async getAllOrders() {
        return this.ordersRepository.findAll();
    }
    async getOrderById(id) {
        const order = await this.ordersRepository.findById(id);
        if (!order) {
            throw new common_1.NotFoundException({
                code: messages_1.ERROR_CODES.NOT_FOUND,
                message: messages_1.MESSAGES.ORDERS.NOT_FOUND,
            });
        }
        return order;
    }
    async getCompanyOrders(companyId) {
        return this.ordersRepository.findByCompanyId(companyId);
    }
    async createOrder(dto) {
        return this.ordersRepository.create(dto);
    }
    async rejectOrder(id, dto) {
        const order = await this.getOrderById(id);
        if (order.status !== 'received') {
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.BAD_REQUEST,
                message: messages_1.MESSAGES.ORDERS.INVALID_STATUS_TRANSITION,
            });
        }
        const updated = await this.ordersRepository.updateStatus(id, 'rejected', dto.rejection_reason);
        return updated;
    }
};
exports.OrdersService = OrdersService;
exports.OrdersService = OrdersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [orders_repository_1.OrdersRepository])
], OrdersService);
//# sourceMappingURL=orders.service.js.map
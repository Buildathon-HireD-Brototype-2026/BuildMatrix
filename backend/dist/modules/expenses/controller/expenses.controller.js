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
exports.ExpensesController = void 0;
const common_1 = require("@nestjs/common");
const expenses_service_1 = require("../service/expenses.service");
const expenses_dto_1 = require("../validation/expenses.dto");
const jwt_auth_guard_1 = require("../../../shared/guards/jwt-auth.guard");
const messages_1 = require("../../../shared/constants/messages");
const expenses_routes_1 = require("../routes/expenses.routes");
let ExpensesController = class ExpensesController {
    constructor(expensesService) {
        this.expensesService = expensesService;
    }
    async getExpensesByTrip(tripId) {
        const data = await this.expensesService.getExpensesByTrip(tripId);
        return {
            message: messages_1.MESSAGES.SUCCESS.DATA_RETRIEVED,
            data,
        };
    }
    async logExpense(dto) {
        const data = await this.expensesService.logExpense(dto);
        return {
            message: messages_1.MESSAGES.TRIPS.EXPENSE_LOGGED,
            data,
        };
    }
};
exports.ExpensesController = ExpensesController;
__decorate([
    (0, common_1.Get)(expenses_routes_1.EXPENSES_ROUTES.TRIP_EXPENSES),
    __param(0, (0, common_1.Param)('tripId', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "getExpensesByTrip", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [expenses_dto_1.CreateExpenseDto]),
    __metadata("design:returntype", Promise)
], ExpensesController.prototype, "logExpense", null);
exports.ExpensesController = ExpensesController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)(expenses_routes_1.EXPENSES_ROUTES.ROOT),
    __metadata("design:paramtypes", [expenses_service_1.ExpensesService])
], ExpensesController);
//# sourceMappingURL=expenses.controller.js.map
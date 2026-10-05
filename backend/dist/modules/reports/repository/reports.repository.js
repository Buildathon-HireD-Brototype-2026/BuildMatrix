"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let ReportsRepository = class ReportsRepository {
    async getMetrics() {
        const ordersRes = await pool_1.pool.query("SELECT COUNT(*) FROM orders");
        const tripsRes = await pool_1.pool.query("SELECT COUNT(*) FROM trips");
        const driversRes = await pool_1.pool.query("SELECT COUNT(*) FROM drivers WHERE status = 'active'");
        const companiesRes = await pool_1.pool.query("SELECT COUNT(*) FROM companies WHERE status = 'active'");
        const payrollRes = await pool_1.pool.query("SELECT COALESCE(SUM(trip_amount), 0) as total_revenue, COALESCE(SUM(driver_amount), 0) as total_payouts FROM payroll_records");
        return {
            totalOrders: parseInt(ordersRes.rows[0].count, 10),
            totalTrips: parseInt(tripsRes.rows[0].count, 10),
            activeDrivers: parseInt(driversRes.rows[0].count, 10),
            activeCompanies: parseInt(companiesRes.rows[0].count, 10),
            totalRevenue: parseFloat(payrollRes.rows[0].total_revenue),
            totalDriverPayouts: parseFloat(payrollRes.rows[0].total_payouts),
        };
    }
};
exports.ReportsRepository = ReportsRepository;
exports.ReportsRepository = ReportsRepository = __decorate([
    (0, common_1.Injectable)()
], ReportsRepository);
//# sourceMappingURL=reports.repository.js.map
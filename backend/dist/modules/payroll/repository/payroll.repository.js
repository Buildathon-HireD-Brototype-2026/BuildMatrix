"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PayrollRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let PayrollRepository = class PayrollRepository {
    async findAll() {
        const res = await pool_1.pool.query('SELECT * FROM payroll_records ORDER BY id DESC');
        return res.rows;
    }
    async findByTripId(tripId) {
        const res = await pool_1.pool.query('SELECT * FROM payroll_records WHERE trip_id = $1', [tripId]);
        return res.rows[0] || null;
    }
    async findByDriverId(driverId) {
        const res = await pool_1.pool.query('SELECT * FROM payroll_records WHERE driver_id = $1 ORDER BY id DESC', [driverId]);
        return res.rows;
    }
    async createRecord(data) {
        const query = `
      INSERT INTO payroll_records (trip_id, driver_id, company_id, trip_amount, applied_rate, driver_amount, company_amount, total_amount, payment_status, payout_status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', 'credited')
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            data.trip_id,
            data.driver_id,
            data.company_id,
            data.trip_amount,
            data.applied_rate,
            data.driver_amount,
            data.company_amount,
            data.total_amount,
        ]);
        return res.rows[0];
    }
};
exports.PayrollRepository = PayrollRepository;
exports.PayrollRepository = PayrollRepository = __decorate([
    (0, common_1.Injectable)()
], PayrollRepository);
//# sourceMappingURL=payroll.repository.js.map
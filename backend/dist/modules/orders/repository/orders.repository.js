"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrdersRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let OrdersRepository = class OrdersRepository {
    async findAll() {
        const res = await pool_1.pool.query('SELECT * FROM orders ORDER BY id DESC');
        return res.rows;
    }
    async findById(id) {
        const res = await pool_1.pool.query('SELECT * FROM orders WHERE id = $1', [id]);
        return res.rows[0] || null;
    }
    async findByCompanyId(companyId) {
        const res = await pool_1.pool.query('SELECT * FROM orders WHERE company_id = $1 ORDER BY id DESC', [companyId]);
        return res.rows;
    }
    async create(data) {
        const query = `
      INSERT INTO orders (company_id, pickup_location, drop_location, requested_date, requested_time, vehicle_type, passenger_count, estimated_amount, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'received')
      RETURNING *
    `;
        const values = [
            data.company_id,
            data.pickup_location,
            data.drop_location,
            data.requested_date,
            data.requested_time,
            data.vehicle_type || null,
            data.passenger_count || 1,
            data.estimated_amount || null,
        ];
        const res = await pool_1.pool.query(query, values);
        return res.rows[0];
    }
    async updateStatus(id, status, rejectionReason) {
        const query = `
      UPDATE orders
      SET status = $1, rejection_reason = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [status, rejectionReason || null, id]);
        return res.rows[0] || null;
    }
};
exports.OrdersRepository = OrdersRepository;
exports.OrdersRepository = OrdersRepository = __decorate([
    (0, common_1.Injectable)()
], OrdersRepository);
//# sourceMappingURL=orders.repository.js.map
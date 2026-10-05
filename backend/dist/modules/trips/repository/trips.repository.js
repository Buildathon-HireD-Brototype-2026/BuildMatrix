"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TripsRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let TripsRepository = class TripsRepository {
    async findAll() {
        const res = await pool_1.pool.query('SELECT * FROM trips ORDER BY id DESC');
        return res.rows;
    }
    async findById(id) {
        const res = await pool_1.pool.query('SELECT * FROM trips WHERE id = $1', [id]);
        return res.rows[0] || null;
    }
    async findByDriverId(driverId) {
        const res = await pool_1.pool.query('SELECT * FROM trips WHERE driver_id = $1 ORDER BY id DESC', [driverId]);
        return res.rows;
    }
    async create(data) {
        const query = `
      INSERT INTO trips (order_id, driver_id, notes, trip_amount, status)
      VALUES ($1, $2, $3, $4, 'assigned')
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            data.order_id,
            data.driver_id,
            data.notes || null,
            data.trip_amount,
        ]);
        return res.rows[0];
    }
    async startTrip(id) {
        const query = `
      UPDATE trips
      SET status = 'ongoing', start_time = NOW(), updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [id]);
        return res.rows[0] || null;
    }
    async completeTrip(id) {
        const query = `
      UPDATE trips
      SET status = 'completed', end_time = NOW(), updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [id]);
        return res.rows[0] || null;
    }
};
exports.TripsRepository = TripsRepository;
exports.TripsRepository = TripsRepository = __decorate([
    (0, common_1.Injectable)()
], TripsRepository);
//# sourceMappingURL=trips.repository.js.map
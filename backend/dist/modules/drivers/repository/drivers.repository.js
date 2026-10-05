"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DriversRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let DriversRepository = class DriversRepository {
    async findAll() {
        const res = await pool_1.pool.query('SELECT * FROM drivers ORDER BY id DESC');
        return res.rows;
    }
    async findById(id) {
        const res = await pool_1.pool.query('SELECT * FROM drivers WHERE id = $1', [id]);
        return res.rows[0] || null;
    }
    async findByUserId(userId) {
        const res = await pool_1.pool.query('SELECT * FROM drivers WHERE user_id = $1', [userId]);
        return res.rows[0] || null;
    }
    async create(data) {
        const query = `
      INSERT INTO drivers (user_id, date_of_birth, license_number, license_expiry, license_type, status)
      VALUES ($1, $2, $3, $4, $5, 'pending')
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            data.user_id,
            data.date_of_birth || null,
            data.license_number || null,
            data.license_expiry || null,
            data.license_type || 'car',
        ]);
        return res.rows[0];
    }
    async findDocuments(driverId) {
        const res = await pool_1.pool.query('SELECT * FROM driver_documents WHERE driver_id = $1 ORDER BY id DESC', [driverId]);
        return res.rows;
    }
    async addDocument(driverId, data) {
        const query = `
      INSERT INTO driver_documents (driver_id, document_type, document_url, expiry_date, verification_status)
      VALUES ($1, $2, $3, $4, 'pending')
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            driverId,
            data.document_type,
            data.document_url,
            data.expiry_date || null,
        ]);
        return res.rows[0];
    }
};
exports.DriversRepository = DriversRepository;
exports.DriversRepository = DriversRepository = __decorate([
    (0, common_1.Injectable)()
], DriversRepository);
//# sourceMappingURL=drivers.repository.js.map
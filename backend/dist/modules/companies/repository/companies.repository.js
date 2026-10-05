"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompaniesRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let CompaniesRepository = class CompaniesRepository {
    async findAll() {
        const res = await pool_1.pool.query('SELECT * FROM companies ORDER BY id DESC');
        return res.rows;
    }
    async findById(id) {
        const res = await pool_1.pool.query('SELECT * FROM companies WHERE id = $1', [id]);
        return res.rows[0] || null;
    }
    async create(data) {
        const query = `
      INSERT INTO companies (name, contact_name, email, phone, address, driver_share_percent, company_share_percent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
        const values = [
            data.name,
            data.contact_name || null,
            data.email || null,
            data.phone || null,
            data.address || null,
            data.driver_share_percent ?? 30.00,
            data.company_share_percent ?? 70.00,
        ];
        const res = await pool_1.pool.query(query, values);
        return res.rows[0];
    }
    async updateSplit(id, driverShare, companyShare) {
        const query = `
      UPDATE companies
      SET driver_share_percent = $1, company_share_percent = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [driverShare, companyShare, id]);
        return res.rows[0] || null;
    }
};
exports.CompaniesRepository = CompaniesRepository;
exports.CompaniesRepository = CompaniesRepository = __decorate([
    (0, common_1.Injectable)()
], CompaniesRepository);
//# sourceMappingURL=companies.repository.js.map
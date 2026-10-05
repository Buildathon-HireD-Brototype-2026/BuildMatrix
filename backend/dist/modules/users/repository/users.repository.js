"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let UsersRepository = class UsersRepository {
    async findAll() {
        const res = await pool_1.pool.query('SELECT id, company_id, name, email, phone, role, status, created_at, updated_at FROM users ORDER BY id DESC');
        return res.rows;
    }
    async findById(id) {
        const res = await pool_1.pool.query('SELECT id, company_id, name, email, phone, role, status, created_at, updated_at FROM users WHERE id = $1', [id]);
        return res.rows[0] || null;
    }
    async updateStatus(id, status) {
        const res = await pool_1.pool.query('UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, company_id, name, email, phone, role, status, created_at, updated_at', [status, id]);
        return res.rows[0] || null;
    }
    async updateCompany(id, company_id) {
        const res = await pool_1.pool.query('UPDATE users SET company_id = $1, updated_at = NOW() WHERE id = $2 RETURNING id, company_id, name, email, phone, role, status, created_at, updated_at', [company_id, id]);
        return res.rows[0] || null;
    }
};
exports.UsersRepository = UsersRepository;
exports.UsersRepository = UsersRepository = __decorate([
    (0, common_1.Injectable)()
], UsersRepository);
//# sourceMappingURL=users.repository.js.map
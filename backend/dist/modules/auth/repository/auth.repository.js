"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let AuthRepository = class AuthRepository {
    async findByEmail(email) {
        const query = 'SELECT * FROM users WHERE email = $1 LIMIT 1';
        const result = await pool_1.pool.query(query, [email]);
        return result.rows[0] || null;
    }
    async findById(id) {
        const query = 'SELECT * FROM users WHERE id = $1 LIMIT 1';
        const result = await pool_1.pool.query(query, [id]);
        return result.rows[0] || null;
    }
    async createUser(data) {
        const query = `
      INSERT INTO users (company_id, name, email, phone, password_hash, role, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
        const values = [
            data.company_id || null,
            data.name,
            data.email,
            data.phone || null,
            data.password_hash,
            data.role,
            data.status || 'active',
        ];
        const result = await pool_1.pool.query(query, values);
        return result.rows[0];
    }
};
exports.AuthRepository = AuthRepository;
exports.AuthRepository = AuthRepository = __decorate([
    (0, common_1.Injectable)()
], AuthRepository);
//# sourceMappingURL=auth.repository.js.map
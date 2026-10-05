"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvoicesRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let InvoicesRepository = class InvoicesRepository {
    async findAll() {
        const res = await pool_1.pool.query('SELECT * FROM monthly_statements ORDER BY id DESC');
        return res.rows;
    }
    async findById(id) {
        const res = await pool_1.pool.query('SELECT * FROM monthly_statements WHERE id = $1', [id]);
        return res.rows[0] || null;
    }
    async findVerifications(statementId) {
        const res = await pool_1.pool.query('SELECT * FROM statement_verifications WHERE statement_id = $1 ORDER BY id ASC', [statementId]);
        return res.rows;
    }
    async createStatement(data) {
        const query = `
      INSERT INTO monthly_statements (company_id, month, year, total_trips, total_amount, total_expenses, net_amount, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            data.company_id,
            data.month,
            data.year,
            data.total_trips || 0,
            data.total_amount || 0.00,
            data.total_expenses || 0.00,
            data.net_amount || 0.00,
        ]);
        return res.rows[0];
    }
    async addVerification(statementId, userId, status, comments) {
        const query = `
      INSERT INTO statement_verifications (statement_id, verified_by, status, comments)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            statementId,
            userId,
            status,
            comments || null,
        ]);
        return res.rows[0];
    }
    async updateStatementStatus(id, status) {
        const res = await pool_1.pool.query('UPDATE monthly_statements SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [status, id]);
        return res.rows[0] || null;
    }
};
exports.InvoicesRepository = InvoicesRepository;
exports.InvoicesRepository = InvoicesRepository = __decorate([
    (0, common_1.Injectable)()
], InvoicesRepository);
//# sourceMappingURL=invoices.repository.js.map
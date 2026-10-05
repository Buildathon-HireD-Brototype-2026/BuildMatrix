"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpensesRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let ExpensesRepository = class ExpensesRepository {
    async findByTripId(tripId) {
        const res = await pool_1.pool.query('SELECT * FROM trip_expenses WHERE trip_id = $1 ORDER BY id DESC', [tripId]);
        return res.rows;
    }
    async create(data) {
        const query = `
      INSERT INTO trip_expenses (trip_id, expense_type, amount, description, receipt_url)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            data.trip_id,
            data.expense_type,
            data.amount,
            data.description || null,
            data.receipt_url || null,
        ]);
        return res.rows[0];
    }
};
exports.ExpensesRepository = ExpensesRepository;
exports.ExpensesRepository = ExpensesRepository = __decorate([
    (0, common_1.Injectable)()
], ExpensesRepository);
//# sourceMappingURL=expenses.repository.js.map
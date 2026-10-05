"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let WalletRepository = class WalletRepository {
    async findByDriverId(driverId) {
        const res = await pool_1.pool.query('SELECT * FROM wallets WHERE driver_id = $1', [driverId]);
        if (res.rows[0])
            return res.rows[0];
        const createRes = await pool_1.pool.query('INSERT INTO wallets (driver_id, balance) VALUES ($1, 0.00) RETURNING *', [driverId]);
        return createRes.rows[0];
    }
    async findTransactions(walletId) {
        const res = await pool_1.pool.query('SELECT * FROM wallet_transactions WHERE wallet_id = $1 ORDER BY id DESC', [walletId]);
        return res.rows;
    }
    async addTransaction(walletId, type, amount, description, tripId) {
        const query = `
      INSERT INTO wallet_transactions (wallet_id, trip_id, transaction_type, amount, description)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            walletId,
            tripId || null,
            type,
            amount,
            description || null,
        ]);
        const balanceChange = type === 'credit' ? amount : -amount;
        await pool_1.pool.query('UPDATE wallets SET balance = balance + $1, updated_at = NOW() WHERE id = $2', [balanceChange, walletId]);
        return res.rows[0];
    }
};
exports.WalletRepository = WalletRepository;
exports.WalletRepository = WalletRepository = __decorate([
    (0, common_1.Injectable)()
], WalletRepository);
//# sourceMappingURL=wallet.repository.js.map
"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OtpsRepository = void 0;
const common_1 = require("@nestjs/common");
const pool_1 = require("../../../shared/database/pool");
let OtpsRepository = class OtpsRepository {
    async createOtp(otpCode, purpose, userId, tripId, expiryMinutes = 10) {
        const query = `
      INSERT INTO otps (user_id, trip_id, otp_code, purpose, status, attempts, expires_at)
      VALUES ($1, $2, $3, $4, 'pending', 0, NOW() + INTERVAL '${expiryMinutes} minutes')
      RETURNING *
    `;
        const res = await pool_1.pool.query(query, [
            userId || null,
            tripId || null,
            otpCode,
            purpose,
        ]);
        return res.rows[0];
    }
    async findActiveOtp(purpose, userId, tripId) {
        let query = `
      SELECT * FROM otps
      WHERE purpose = $1 AND status = 'pending' AND expires_at > NOW()
    `;
        const params = [purpose];
        if (tripId) {
            query += ` AND trip_id = $2`;
            params.push(tripId);
        }
        else if (userId) {
            query += ` AND user_id = $2`;
            params.push(userId);
        }
        query += ` ORDER BY id DESC LIMIT 1`;
        const res = await pool_1.pool.query(query, params);
        return res.rows[0] || null;
    }
    async incrementAttempts(id) {
        await pool_1.pool.query('UPDATE otps SET attempts = attempts + 1 WHERE id = $1', [id]);
    }
    async markVerified(id) {
        await pool_1.pool.query("UPDATE otps SET status = 'verified', verified_at = NOW() WHERE id = $1", [id]);
    }
    async markExpired(id) {
        await pool_1.pool.query("UPDATE otps SET status = 'expired' WHERE id = $1", [id]);
    }
};
exports.OtpsRepository = OtpsRepository;
exports.OtpsRepository = OtpsRepository = __decorate([
    (0, common_1.Injectable)()
], OtpsRepository);
//# sourceMappingURL=otps.repository.js.map
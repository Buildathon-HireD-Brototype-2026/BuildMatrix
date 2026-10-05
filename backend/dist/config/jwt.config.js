"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jwtConfig = void 0;
const jwtConfig = () => ({
    secret: process.env.JWT_SECRET || 'super_secret_jwt_key_hired_2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
});
exports.jwtConfig = jwtConfig;
//# sourceMappingURL=jwt.config.js.map
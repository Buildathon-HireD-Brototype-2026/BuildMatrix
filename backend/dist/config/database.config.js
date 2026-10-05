"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseConfig = void 0;
const databaseConfig = () => ({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hired_db',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});
exports.databaseConfig = databaseConfig;
//# sourceMappingURL=database.config.js.map
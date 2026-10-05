"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const fs = require("fs");
const path = require("path");
const pool_1 = require("./pool");
async function runMigration() {
    console.log('Running database schema migrations...');
    const sqlPath = path.join(__dirname, 'migrations', '001_initial_schema.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    try {
        await pool_1.pool.query(sql);
        console.log('✅ PostgreSQL Schema Migration Completed Successfully!');
    }
    catch (error) {
        console.error('❌ Migration Error:', error);
    }
    finally {
        await pool_1.pool.end();
    }
}
runMigration();
//# sourceMappingURL=migrate.js.map
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { pool } from './pool';

async function runMigration() {
  console.log('Running database schema migrations...');
  const sqlPath = path.join(__dirname, 'migrations', '001_initial_schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  try {
    await pool.query(sql);
    console.log('✅ PostgreSQL Schema Migration Completed Successfully!');
  } catch (error) {
    console.error('❌ Migration Error:', error);
  } finally {
    await pool.end();
  }
}

runMigration();

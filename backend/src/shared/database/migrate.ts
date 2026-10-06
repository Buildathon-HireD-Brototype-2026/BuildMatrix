import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { pool } from './pool';

export async function runMigration() {
  console.log('Running database schema migrations...');

  const distSqlPath = path.join(__dirname, 'migrations', '001_initial_schema.sql');
  const srcSqlPath = path.join(process.cwd(), 'src', 'shared', 'database', 'migrations', '001_initial_schema.sql');

  const sqlPath = fs.existsSync(distSqlPath)
    ? distSqlPath
    : fs.existsSync(srcSqlPath)
    ? srcSqlPath
    : null;

  if (!sqlPath) {
    console.error(`❌ Migration SQL file not found in dist or src folders.`);
    return;
  }

  const sql = fs.readFileSync(sqlPath, 'utf8');

  try {
    await pool.query(sql);
    console.log('✅ PostgreSQL Schema Migration Completed Successfully!');
  } catch (error) {
    console.error('❌ Migration Error:', error);
  }
}

if (require.main === module) {
  runMigration().finally(() => pool.end());
}

import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { pool } from './pool';

export async function runMigration() {
  console.log('Running database schema migrations...');

  // Discover migration files from src or dist
  const srcMigrationsDir = path.join(process.cwd(), 'src', 'shared', 'database', 'migrations');
  const distMigrationsDir = path.join(__dirname, 'migrations');

  const migrationsDir = fs.existsSync(srcMigrationsDir) && fs.readdirSync(srcMigrationsDir).some(f => f.endsWith('.sql'))
    ? srcMigrationsDir
    : fs.existsSync(distMigrationsDir) && fs.readdirSync(distMigrationsDir).some(f => f.endsWith('.sql'))
    ? distMigrationsDir
    : null;

  if (!migrationsDir) {
    console.error(`❌ Migration directory not found in dist or src folders.`);
    return;
  }

  const sqlFiles = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of sqlFiles) {
    const sqlPath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(sqlPath, 'utf8');
    try {
      await pool.query(sql);
      console.log(`✅ Migration ${file} completed successfully!`);
    } catch (error) {
      console.error(`❌ Migration Error in ${file}:`, error);
    }
  }

  console.log('✅ All PostgreSQL Schema Migrations Completed!');
}

if (require.main === module) {
  runMigration().finally(() => pool.end());
}


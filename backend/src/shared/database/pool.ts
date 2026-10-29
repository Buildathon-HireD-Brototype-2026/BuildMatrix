import 'dotenv/config';
import { Pool, PoolClient, QueryResult, types } from 'pg';
import { databaseConfig } from '../../config/database.config';

// Force node-postgres to return DATE (OID 1082) as a plain YYYY-MM-DD string
// instead of converting to a local Date object which shifts to UTC midnight.
types.setTypeParser(1082, (val: string) => val);

// Force node-postgres to parse PostgreSQL BIGINT (OID 20, int8) as JavaScript integer numbers.
// Database tables use BIGINT for scalable 64-bit auto-incrementing primary and foreign keys.
// In Node.js / TypeScript, mapping OID 20 to numbers matches entity interfaces (id: number).
types.setTypeParser(20, (val: string) => (val === null ? null : parseInt(val, 10)));

const config = databaseConfig();

export type DatabaseClient = PoolClient;

export const pool = new Pool({
  connectionString: config.connectionString,
  max: config.max,
  idleTimeoutMillis: config.idleTimeoutMillis,
  connectionTimeoutMillis: config.connectionTimeoutMillis,
  keepAlive: (config as any).keepAlive,
  keepAliveInitialDelayMillis: (config as any).keepAliveInitialDelayMillis,
  ssl: config.ssl,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

// Non-blocking warmup ping on module initialization to prevent first-request cold connection latency
pool
  .query('SELECT 1')
  .catch((err) => {
    // Non-fatal: if offline or initializing during mock tests, suppress error
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[PostgreSQL Pool] Background warmup ping notice:', err.message);
    }
  });

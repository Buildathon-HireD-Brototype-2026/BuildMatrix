export const databaseConfig = () => ({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/BuildMatrix_hired_db',
  max: 20,
  idleTimeoutMillis: 300000, // 5 minutes (prevents aggressive teardown & cold reconnects)
  connectionTimeoutMillis: 20000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
  ssl: process.env.DATABASE_URL?.includes('neon.tech') || process.env.DATABASE_URL?.includes('sslmode')
    ? { rejectUnauthorized: false }
    : undefined,
});

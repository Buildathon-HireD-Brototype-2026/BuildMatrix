export const databaseConfig = () => ({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hired_db',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

import 'dotenv/config';
export interface EnvConfig {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_ACCESS_EXPIRES_IN: string;
  JWT_REFRESH_SECRET: string;
  JWT_REFRESH_EXPIRES_IN: string;
  MAX_FILE_SIZE: number;
  UPLOAD_DIR: string;
}

export const envConfig = (): EnvConfig => {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = parseInt(process.env.PORT || '5000', 10);
  const databaseUrl =
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/BuildMatrix_hired_db';

  const rawAccessSecret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
  const rawRefreshSecret = process.env.JWT_REFRESH_SECRET;

  if (nodeEnv === 'production' && (!rawAccessSecret || !rawRefreshSecret)) {
    throw new Error('[Security Exception] JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be configured in production!');
  }

  const jwtAccessSecret =
    rawAccessSecret ||
    (nodeEnv === 'test'
      ? `test_ephemeral_jwt_access_secret_${process.env.JEST_WORKER_ID || '0'}`
      : '');

  const jwtAccessExpiresIn =
    process.env.JWT_ACCESS_EXPIRES_IN ||
    process.env.JWT_EXPIRES_IN ||
    '15m';

  const jwtRefreshSecret =
    rawRefreshSecret ||
    (nodeEnv === 'test'
      ? `test_ephemeral_jwt_refresh_secret_${process.env.JEST_WORKER_ID || '0'}`
      : '');

  if (!jwtAccessSecret || !jwtRefreshSecret) {
    throw new Error(
      '[Security Exception] Missing required JWT secrets. Set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET in your environment or Infisical.',
    );
  }

  const jwtRefreshExpiresIn =
    process.env.JWT_REFRESH_EXPIRES_IN ||
    '7d';

  const maxFileSize = parseInt(process.env.MAX_FILE_SIZE || '5242880', 10);
  const uploadDir = process.env.UPLOAD_DIR || 'uploads/driver-documents';

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_ACCESS_EXPIRES_IN: jwtAccessExpiresIn,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    JWT_REFRESH_EXPIRES_IN: jwtRefreshExpiresIn,
    MAX_FILE_SIZE: maxFileSize,
    UPLOAD_DIR: uploadDir,
  };
};

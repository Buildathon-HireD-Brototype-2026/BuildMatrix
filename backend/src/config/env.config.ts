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
    'postgresql://postgres:postgres@localhost:5432/hired_db';

  const jwtAccessSecret =
    process.env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    'super_secret_access_jwt_key_hired_2026_x87q92z';

  const jwtAccessExpiresIn =
    process.env.JWT_ACCESS_EXPIRES_IN ||
    process.env.JWT_EXPIRES_IN ||
    '15m';

  const jwtRefreshSecret =
    process.env.JWT_REFRESH_SECRET ||
    'super_secret_refresh_jwt_key_hired_2026_m94p51k';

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

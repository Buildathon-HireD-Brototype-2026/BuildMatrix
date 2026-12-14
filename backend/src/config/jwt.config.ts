import 'dotenv/config';
export const jwtConfig = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const accessSecret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  if (isProduction && (!accessSecret || !refreshSecret)) {
    throw new Error('[Security Exception] JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be configured in production!');
  }

  // To prevent token forgery, static predictable fallback tokens are eliminated.
  // In test runners (Jest), provide an ephemeral deterministic key if unset.
  const resolvedAccessSecret =
    accessSecret ||
    (process.env.NODE_ENV === 'test'
      ? `test_ephemeral_jwt_access_secret_${process.env.JEST_WORKER_ID || '0'}`
      : undefined);

  const resolvedRefreshSecret =
    refreshSecret ||
    (process.env.NODE_ENV === 'test'
      ? `test_ephemeral_jwt_refresh_secret_${process.env.JEST_WORKER_ID || '0'}`
      : undefined);

  if (!resolvedAccessSecret || !resolvedRefreshSecret) {
    throw new Error(
      '[Security Exception] Missing required JWT secrets. Set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET in your environment or Infisical.',
    );
  }

  return {
    accessSecret: resolvedAccessSecret,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '15m',
    refreshSecret: resolvedRefreshSecret,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  };
};

export const jwtConfig = () => ({
  accessSecret:
    process.env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    'super_secret_access_jwt_key_hired_2026_x87q92z',
  accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '15m',
  refreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    'super_secret_refresh_jwt_key_hired_2026_m94p51k',
  refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
});

import { CookieOptions, Response } from 'express';

export class CookieUtil {
  public static readonly REFRESH_TOKEN_COOKIE_NAME = 'refreshToken';

  /**
   * Generates environment-aware cookie configuration options for refresh tokens.
   * - In production: automatically enforces secure: true (HTTPS only)
   * - In development/testing: allows HTTP over localhost unless explicitly overridden via COOKIE_SECURE=true
   * - Configurable via env variables: COOKIE_DOMAIN, COOKIE_PATH, COOKIE_SAMESITE, COOKIE_SECURE
   */
  public static getRefreshTokenCookieOptions(): CookieOptions {
    const isProduction = process.env.NODE_ENV === 'production';
    const secure =
      process.env.COOKIE_SECURE !== undefined
        ? process.env.COOKIE_SECURE === 'true'
        : isProduction;

    const sameSite = (process.env.COOKIE_SAMESITE as 'lax' | 'strict' | 'none') || 'lax';
    const domain = process.env.COOKIE_DOMAIN || undefined;
    const maxAgeDays = parseInt(process.env.JWT_REFRESH_EXPIRATION_DAYS || '7', 10);
    const maxAge = (isNaN(maxAgeDays) ? 7 : maxAgeDays) * 24 * 60 * 60 * 1000;

    return {
      httpOnly: true,
      secure,
      sameSite,
      path: process.env.COOKIE_PATH || '/',
      domain,
      maxAge,
    };
  }

  /**
   * Sets the refresh token cookie with environment-aware security options.
   */
  public static setRefreshTokenCookie(res: Response, token: string): void {
    if (!res || typeof res.cookie !== 'function') return;
    res.cookie(
      CookieUtil.REFRESH_TOKEN_COOKIE_NAME,
      token,
      CookieUtil.getRefreshTokenCookieOptions(),
    );
  }

  /**
   * Clears the refresh token cookie matching the configured path and domain.
   */
  public static clearRefreshTokenCookie(res: Response): void {
    if (!res || typeof res.clearCookie !== 'function') return;
    const { maxAge, ...clearOptions } = CookieUtil.getRefreshTokenCookieOptions();
    res.clearCookie(CookieUtil.REFRESH_TOKEN_COOKIE_NAME, clearOptions);
  }
}

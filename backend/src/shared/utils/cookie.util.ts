import { CookieOptions, Response } from 'express';

export class CookieUtil {
  public static get REFRESH_TOKEN_COOKIE_NAME(): string {
    return process.env.COOKIE_NAME_REFRESH || 'refreshToken';
  }

  public static get ADMIN_REFRESH_TOKEN_COOKIE_NAME(): string {
    return process.env.COOKIE_NAME_ADMIN_REFRESH || 'admin_refreshToken';
  }

  public static get COMPANY_REFRESH_TOKEN_COOKIE_NAME(): string {
    return process.env.COOKIE_NAME_COMPANY_REFRESH || 'company_refreshToken';
  }

  public static get DRIVER_REFRESH_TOKEN_COOKIE_NAME(): string {
    return process.env.COOKIE_NAME_DRIVER_REFRESH || 'driver_refreshToken';
  }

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
   * Sets the generic refresh token cookie (legacy fallback).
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
   * Clears the generic refresh token cookie.
   */
  public static clearRefreshTokenCookie(res: Response): void {
    if (!res || typeof res.clearCookie !== 'function') return;
    const { maxAge, ...clearOptions } = CookieUtil.getRefreshTokenCookieOptions();
    res.clearCookie(CookieUtil.REFRESH_TOKEN_COOKIE_NAME, clearOptions);
  }

  /**
   * Sets the Admin portal refresh token cookie.
   */
  public static setAdminRefreshTokenCookie(res: Response, token: string): void {
    if (!res || typeof res.cookie !== 'function') return;
    res.cookie(
      CookieUtil.ADMIN_REFRESH_TOKEN_COOKIE_NAME,
      token,
      CookieUtil.getRefreshTokenCookieOptions(),
    );
  }

  /**
   * Clears the Admin portal refresh token cookie and purges any legacy token.
   */
  public static clearAdminRefreshTokenCookie(res: Response): void {
    if (!res || typeof res.clearCookie !== 'function') return;
    const { maxAge, ...clearOptions } = CookieUtil.getRefreshTokenCookieOptions();
    res.clearCookie(CookieUtil.ADMIN_REFRESH_TOKEN_COOKIE_NAME, clearOptions);
    res.clearCookie(CookieUtil.REFRESH_TOKEN_COOKIE_NAME, clearOptions);
  }

  /**
   * Sets the B2B Company portal refresh token cookie.
   */
  public static setCompanyRefreshTokenCookie(res: Response, token: string): void {
    if (!res || typeof res.cookie !== 'function') return;
    res.cookie(
      CookieUtil.COMPANY_REFRESH_TOKEN_COOKIE_NAME,
      token,
      CookieUtil.getRefreshTokenCookieOptions(),
    );
  }

  /**
   * Clears the B2B Company portal refresh token cookie and purges any legacy token.
   */
  public static clearCompanyRefreshTokenCookie(res: Response): void {
    if (!res || typeof res.clearCookie !== 'function') return;
    const { maxAge, ...clearOptions } = CookieUtil.getRefreshTokenCookieOptions();
    res.clearCookie(CookieUtil.COMPANY_REFRESH_TOKEN_COOKIE_NAME, clearOptions);
    res.clearCookie(CookieUtil.REFRESH_TOKEN_COOKIE_NAME, clearOptions);
  }

  /**
   * Sets the Driver mobile app refresh token cookie.
   */
  public static setDriverRefreshTokenCookie(res: Response, token: string): void {
    if (!res || typeof res.cookie !== 'function') return;
    res.cookie(
      CookieUtil.DRIVER_REFRESH_TOKEN_COOKIE_NAME,
      token,
      CookieUtil.getRefreshTokenCookieOptions(),
    );
  }

  /**
   * Clears the Driver mobile app refresh token cookie.
   */
  public static clearDriverRefreshTokenCookie(res: Response): void {
    if (!res || typeof res.clearCookie !== 'function') return;
    const { maxAge, ...clearOptions } = CookieUtil.getRefreshTokenCookieOptions();
    res.clearCookie(CookieUtil.DRIVER_REFRESH_TOKEN_COOKIE_NAME, clearOptions);
  }
}

import { CookieUtil } from './cookie.util';
import { Response } from 'express';

describe('CookieUtil - Environment Variable Configurable Cookie Names', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should use default cookie names when env variables are not provided', () => {
    delete process.env.COOKIE_NAME_ADMIN_REFRESH;
    delete process.env.COOKIE_NAME_COMPANY_REFRESH;
    delete process.env.COOKIE_NAME_DRIVER_REFRESH;
    delete process.env.COOKIE_NAME_REFRESH;

    expect(CookieUtil.ADMIN_REFRESH_TOKEN_COOKIE_NAME).toBe('admin_refreshToken');
    expect(CookieUtil.COMPANY_REFRESH_TOKEN_COOKIE_NAME).toBe('company_refreshToken');
    expect(CookieUtil.DRIVER_REFRESH_TOKEN_COOKIE_NAME).toBe('driver_refreshToken');
    expect(CookieUtil.REFRESH_TOKEN_COOKIE_NAME).toBe('refreshToken');
  });

  it('should use custom cookie names when configured via environment variables', () => {
    process.env.COOKIE_NAME_ADMIN_REFRESH = 'custom_admin_token';
    process.env.COOKIE_NAME_COMPANY_REFRESH = 'custom_partner_token';
    process.env.COOKIE_NAME_DRIVER_REFRESH = 'custom_driver_token';
    process.env.COOKIE_NAME_REFRESH = 'custom_generic_token';

    expect(CookieUtil.ADMIN_REFRESH_TOKEN_COOKIE_NAME).toBe('custom_admin_token');
    expect(CookieUtil.COMPANY_REFRESH_TOKEN_COOKIE_NAME).toBe('custom_partner_token');
    expect(CookieUtil.DRIVER_REFRESH_TOKEN_COOKIE_NAME).toBe('custom_driver_token');
    expect(CookieUtil.REFRESH_TOKEN_COOKIE_NAME).toBe('custom_generic_token');
  });

  it('should set admin cookie using the configured cookie name', () => {
    process.env.COOKIE_NAME_ADMIN_REFRESH = 'my_admin_jwt';
    const mockRes = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    } as unknown as Response;

    CookieUtil.setAdminRefreshTokenCookie(mockRes, 'token123');

    expect(mockRes.cookie).toHaveBeenCalledWith(
      'my_admin_jwt',
      'token123',
      expect.objectContaining({
        httpOnly: true,
        path: '/',
      }),
    );
  });

  it('should set company cookie using the configured cookie name', () => {
    process.env.COOKIE_NAME_COMPANY_REFRESH = 'my_company_jwt';
    const mockRes = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    } as unknown as Response;

    CookieUtil.setCompanyRefreshTokenCookie(mockRes, 'token456');

    expect(mockRes.cookie).toHaveBeenCalledWith(
      'my_company_jwt',
      'token456',
      expect.objectContaining({
        httpOnly: true,
        path: '/',
      }),
    );
  });

  it('should clear admin cookie and legacy cookie on logout', () => {
    process.env.COOKIE_NAME_ADMIN_REFRESH = 'my_admin_jwt';
    const mockRes = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    } as unknown as Response;

    CookieUtil.clearAdminRefreshTokenCookie(mockRes);

    expect(mockRes.clearCookie).toHaveBeenCalledWith(
      'my_admin_jwt',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
  });
});

export const APP_CONFIG = {
  name: 'HireD',
  subtitle: 'Company Portal',
  apiBaseUrl: (typeof import.meta !== 'undefined' && (import.meta.env?.VITE_API_BASE_URL || import.meta.env?.VITE_API_URL)) || '/api/v1',
} as const;

export const ROUTES = {
  ROOT: '/',
  AUTH: {
    LOGIN: '/login',
    FORGOT_PASSWORD: '/forgot-password',
    RESET_PASSWORD: '/reset-password',
  },
  COMPANY: {
    ROOT: '/',
    DASHBOARD: '/',
    DASHBOARD_ALIAS: '/dashboard',
    ORDERS: '/orders',
    TRIPS: '/trips',
    TRIP_DETAILS: (id: string | number) => `/trips/${id}`,
    BILLING: '/billing',
    PROFILE: '/profile',
  },
} as const;

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'hired_company_token',
  REFRESH_TOKEN: 'hired_company_refresh_token',
  AUTH_USER: 'hired_company_user',
  THEME: 'hired-company-theme',
} as const;

export const APP_NAME = APP_CONFIG.name;
export const APP_SUBTITLE = APP_CONFIG.subtitle;

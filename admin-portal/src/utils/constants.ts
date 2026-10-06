import { NavSection } from '../types/navigation.types';

export const APP_NAME = 'HireD';
export const APP_SUBTITLE = 'Transportation Management System';

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'hired_admin_token',
  REFRESH_TOKEN: 'hired_admin_refresh_token',
  AUTH_USER: 'hired_admin_user',
  THEME: 'hired_admin_theme',
} as const;

export const ADMIN_ROUTES = {
  ROOT: '/admin',
  LOGIN: '/admin/login',
  DASHBOARD: '/admin/dashboard',
  COMPANIES: '/admin/companies',
  DRIVERS: '/admin/drivers',
  USERS: '/admin/users',
  ORDERS: '/admin/orders',
  TRIPS: '/admin/trips',
  EXPENSES: '/admin/expenses',
  PAYROLL: '/admin/payroll',
  WALLET: '/admin/wallet',
  INVOICES: '/admin/invoices',
  REPORTS: '/admin/reports',
  MONTHLY_STATEMENTS: '/admin/monthly-statements',
  SETTINGS: '/admin/settings',
  HELP: '/admin/help',
} as const;

export const ADMIN_NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        title: 'Dashboard',
        path: ADMIN_ROUTES.DASHBOARD,
        icon: 'grid_view',
      },
      {
        title: 'Companies',
        path: ADMIN_ROUTES.COMPANIES,
        icon: 'apartment',
      },
      {
        title: 'Drivers',
        path: ADMIN_ROUTES.DRIVERS,
        icon: 'badge',
      },
      {
        title: 'Orders',
        path: ADMIN_ROUTES.ORDERS,
        icon: 'local_shipping',
        badge: 12,
        badgeVariant: 'primary',
      },
      {
        title: 'Trips',
        path: ADMIN_ROUTES.TRIPS,
        icon: 'route',
      },
      {
        title: 'Payroll',
        path: ADMIN_ROUTES.PAYROLL,
        icon: 'payments',
      },
      {
        title: 'Monthly Statements',
        path: ADMIN_ROUTES.MONTHLY_STATEMENTS,
        icon: 'receipt_long',
      },
    ],
  },
];

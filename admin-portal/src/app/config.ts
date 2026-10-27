import { NavSection } from '../types/navigation.types';

export const APP_CONFIG = {
  name: 'HireD',
  subtitle: 'Transportation Management System',
  apiBaseUrl: (typeof import.meta !== 'undefined' && (import.meta.env?.VITE_API_BASE_URL || import.meta.env?.VITE_API_URL)) || '/api/v1',
} as const;

export const ROUTES = {
  ROOT: '/',
  AUTH: {
    LOGIN: '/auth/login',
  },
  ADMIN: {
    ROOT: '/admin',
    LOGIN: '/admin/login',
    DASHBOARD: '/admin/dashboard',
    COMPANIES: '/admin/companies',
    COMPANY_DETAILS: (id: string | number) => `/admin/companies/${id}`,
    DRIVERS: '/admin/drivers',
    KYC: '/admin/drivers',
    ROSTER: '/admin/roster',
    ORDERS: '/admin/orders',
    ORDER_DETAILS: (id: string | number) => `/admin/orders/${id}`,
    TRIPS: '/admin/trips',
    TRIP_DETAILS: (id: string | number) => `/admin/trips/${id}`,
    EXPENSES: '/admin/expenses',
    EXPENSE_DETAILS: (id: string | number) => `/admin/expenses/${id}`,
    PAYROLL: '/admin/payroll',
    PAYROLL_DETAILS: (id: string | number) => `/admin/payroll/${id}`,
    WALLET: '/admin/wallet',
    INVOICES: '/admin/invoices',
    MONTHLY_STATEMENTS: '/admin/monthly-statements',
    STATEMENT_DETAILS: (id: string | number) => `/admin/monthly-statements/${id}`,
    AUDIT_LOGS: '/admin/audit-logs',
    REPORTS: '/admin/reports',
    USERS: '/admin/users',
    SETTINGS: '/admin/settings',
    HELP: '/admin/help',
  },
} as const;

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'hired_admin_token',
  REFRESH_TOKEN: 'hired_admin_refresh_token',
  AUTH_USER: 'hired_admin_user',
  THEME: 'hired_admin_theme',
} as const;

export const ADMIN_NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        title: 'Dashboard',
        path: ROUTES.ADMIN.DASHBOARD,
        icon: 'grid_view',
      },
    ],
  },
  {
    title: 'Operations',
    items: [
      {
        title: 'Orders',
        path: ROUTES.ADMIN.ORDERS,
        icon: 'local_shipping',
        badge: 12,
        badgeVariant: 'primary',
      },
      {
        title: 'Trips',
        path: ROUTES.ADMIN.TRIPS,
        icon: 'route',
      },
      {
        title: 'Driver Roster',
        path: ROUTES.ADMIN.ROSTER,
        icon: 'calendar_month',
      },
    ],
  },
  {
    title: 'Management',
    items: [
      {
        title: 'Driver KYC',
        path: ROUTES.ADMIN.DRIVERS,
        icon: 'verified_user',
        badge: 'KYC',
        badgeVariant: 'warning',
      },
      {
        title: 'Companies',
        path: ROUTES.ADMIN.COMPANIES,
        icon: 'apartment',
      },
      {
        title: 'Users',
        path: ROUTES.ADMIN.USERS,
        icon: 'group',
      },
    ],
  },
  {
    title: 'Finance',
    items: [
      {
        title: 'Expenses',
        path: ROUTES.ADMIN.EXPENSES,
        icon: 'account_balance_wallet',
      },
      {
        title: 'Payroll',
        path: ROUTES.ADMIN.PAYROLL,
        icon: 'payments',
      },
      {
        title: 'Wallet',
        path: ROUTES.ADMIN.WALLET,
        icon: 'wallet',
      },
      {
        title: 'Invoices',
        path: ROUTES.ADMIN.INVOICES,
        icon: 'receipt_long',
      },
      {
        title: 'Monthly Statements',
        path: ROUTES.ADMIN.MONTHLY_STATEMENTS,
        icon: 'table_chart',
      },
    ],
  },
  {
    title: 'Analytics & Audit',
    items: [
      {
        title: 'Audit Logs',
        path: ROUTES.ADMIN.AUDIT_LOGS,
        icon: 'manage_search',
      },
      {
        title: 'Reports',
        path: ROUTES.ADMIN.REPORTS,
        icon: 'bar_chart',
      },
    ],
  },
];

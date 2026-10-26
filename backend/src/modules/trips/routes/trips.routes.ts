export const TRIPS_ROUTES = {
  ROOT: 'trips',
  ADMIN_ROOT: 'admin/trips',
  DRIVER_ROOT: 'driver/trips',
  COMPANY_ROOT: 'company/trips',
  BY_ID: ':id',
  ASSIGN: ':id/assign',
  AMOUNT: ':id/amount',
  ETA: ':id/eta',
  START: ':id/start',
  CLOSE: ':id/close',
  REPORT: ':id/report',
  SELFIE: ':id/selfie',
} as const;

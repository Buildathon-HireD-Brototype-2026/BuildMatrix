export const PAYROLL_ROUTES = {
  ROOT: 'payroll',
  ADMIN_ROOT: 'admin/payroll',
  TRIP_RECORD: 'trip/:tripId',
  DRIVER_RECORDS: 'driver/:driverId',
  BY_ID: ':id',
} as const;

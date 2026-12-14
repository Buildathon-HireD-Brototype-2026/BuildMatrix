export const EXPENSES_ROUTES = {
  ROOT: 'expenses',
  ADMIN_ROOT: 'admin/expenses',
  DRIVER_ROOT: 'driver/expenses',
  BY_ID: ':id',
  TRIP_EXPENSES: 'trip/:tripId',
  REIMBURSE: ':id/reimburse',
} as const;

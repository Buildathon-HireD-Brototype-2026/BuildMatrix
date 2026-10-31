export const ORDERS_ROUTES = {
  // Admin routes
  ROOT: 'orders',
  ADMIN_ROOT: 'admin/orders',
  BY_ID: ':id',
  TRIP: ':id/trip',
  ACCEPT: ':id/accept',
  REJECT: ':id/reject',

  // Company-facing routes (BE-201)
  // Mounted under COMPANY_ROOT controller: 'company/orders'
  COMPANY_ROOT: 'company/orders',
  COMPANY_BY_ID: ':orderId',
  COMPANY_CANCEL: ':orderId/cancel',
} as const;

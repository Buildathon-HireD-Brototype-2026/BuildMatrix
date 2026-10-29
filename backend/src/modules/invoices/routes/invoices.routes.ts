export const INVOICES_ROUTES = {
  ROOT: 'invoices',
  ADMIN_ROOT: 'admin/invoices',
  ADMIN_STATEMENTS: 'admin/statements',
  STATEMENTS: 'statements',
  COMPANY_STATEMENTS: 'company/statements',
  COMPANY_INVOICES: 'company/invoices',
  BY_ID: ':id',
  GENERATE: 'generate',
  VERIFY: ':statementId/verify',
  PUBLISH: ':statementId/publish',
  VERIFICATION: ':statementId/verification',
  TRIPS: ':statementId/trips',
} as const;


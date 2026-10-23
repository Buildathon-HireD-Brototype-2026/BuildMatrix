export const INVOICES_ROUTES = {
  ROOT: 'invoices',
  ADMIN_ROOT: 'admin/invoices',
  ADMIN_STATEMENTS: 'admin/statements',
  STATEMENTS: 'statements',
  COMPANY_STATEMENTS: 'company/statements',
  BY_ID: ':id',
  GENERATE: 'generate',
  VERIFY: ':statementId/verify',
  VERIFICATION: ':statementId/verification',
} as const;


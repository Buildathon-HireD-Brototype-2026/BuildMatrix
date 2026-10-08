export const COMPANIES_ROUTES = {
  ROOT: 'companies',
  ADMIN_ROOT: 'admin/companies',
  BY_ID: ':id',
  SPLIT: ':id/split',
  DOCUMENTS: ':id/documents',
  DOCUMENT_BY_ID: ':id/documents/:documentId',
  DOCUMENT_STATUS: ':id/documents/:documentId/status',
  DOCUMENT_DOWNLOAD: ':id/documents/:documentId/download',
} as const;

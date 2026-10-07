export const DRIVERS_ROUTES = {
  ROOT: 'drivers',
  ADMIN_ROOT: 'admin/drivers',
  BY_ID: ':id',
  DOCUMENTS: ':id/documents',
  UPLOAD_DOCUMENT: ':id/documents/upload',
  DOCUMENT_DOWNLOAD: ':id/documents/:documentId/download',
} as const;


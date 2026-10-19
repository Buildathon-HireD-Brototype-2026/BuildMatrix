export const DRIVERS_ROUTES = {
  ROOT: 'drivers',
  ADMIN_ROOT: 'admin/drivers',
  BY_ID: ':id',
  DOCUMENTS: ':id/documents',
  UPLOAD_DOCUMENT: ':id/documents/upload',
  DOCUMENT_DOWNLOAD: ':id/documents/:documentId/download',

  // Driver KYC Flow
  KYC_STATE: 'kyc/state',
  KYC_UPLOAD_URL: 'kyc/upload-url',
  KYC_LOCAL_UPLOAD: 'kyc/local-upload',
  KYC_VIEW: 'kyc/view',
  KYC_STEP_PERSONAL: 'kyc/step/personal',
  KYC_STEP_SELFIE: 'kyc/step/selfie',
  KYC_STEP_DOCUMENT: 'kyc/step/document/:type',
  KYC_STEP_NOMINEE: 'kyc/step/nominee',
  KYC_SUBMIT: 'kyc/submit',
  KYC_PINCODE: 'kyc/pincode/:pincode',

  // Driver Availability & Shift Calendar
  AVAILABILITY: 'availability',
  AVAILABILITY_BY_ID: 'availability/:id',
  ROSTER: 'roster',
  ADMIN_DRIVER_CALENDAR: ':id/calendar',

  // Admin KYC & Account Status Actions
  ADMIN_KYC_QUEUE: 'kyc/queue',
  ADMIN_KYC_DOSSIER: 'kyc/:id',
  ADMIN_KYC_APPROVE: 'kyc/:id/approve',
  ADMIN_KYC_REJECT: 'kyc/:id/reject',
  BLOCK: ':id/block',
  ALLOW: ':id/allow',
  UNBLOCK: ':id/unblock',

  // Push Notifications
  PUSH_TOKEN: 'push-token',
} as const;


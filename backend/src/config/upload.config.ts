/**
 * File Upload Configuration
 * Centralized configuration for document upload security settings.
 * Values are configurable via environment variables where appropriate.
 */

// Maximum file size in bytes (default: 5MB)
export const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '5242880', 10);

// Allowed MIME types for document uploads
export const ALLOWED_MIME_TYPES: readonly string[] = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
] as const;

// Allowed file extensions (lowercase, without dot)
export const ALLOWED_EXTENSIONS: readonly string[] = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
] as const;

// Dangerous/blocked file extensions that must never be uploaded
export const BLOCKED_EXTENSIONS: readonly string[] = [
  'exe', 'bat', 'cmd', 'sh', 'bash', 'zsh',
  'js', 'mjs', 'cjs', 'ts', 'jsx', 'tsx',
  'php', 'php3', 'php4', 'php5', 'phtml',
  'jsp', 'jspx', 'asp', 'aspx',
  'html', 'htm', 'xhtml', 'shtml',
  'py', 'pyc', 'pyo', 'rb', 'pl', 'cgi',
  'com', 'msi', 'scr', 'pif', 'vbs', 'vbe',
  'wsf', 'wsh', 'ps1', 'psm1', 'psd1',
  'dll', 'so', 'dylib',
  'jar', 'war', 'ear', 'class',
  'swf', 'svg', 'xml', 'xsl',
  'hta', 'inf', 'reg',
] as const;

// Valid document types that can be uploaded (matches existing driver_documents.document_type values)
export const VALID_DOCUMENT_TYPES: readonly string[] = [
  'license',
  'identity',
  'selfie',
] as const;

// File magic byte signatures for content-level MIME verification
export const FILE_SIGNATURES: ReadonlyMap<string, readonly { offset: number; bytes: readonly number[] }[]> = new Map([
  ['application/pdf', [{ offset: 0, bytes: [0x25, 0x50, 0x44, 0x46] }]],           // %PDF
  ['image/jpeg', [{ offset: 0, bytes: [0xFF, 0xD8, 0xFF] }]],                       // JPEG SOI
  ['image/jpg', [{ offset: 0, bytes: [0xFF, 0xD8, 0xFF] }]],                        // JPEG SOI
  ['image/png', [{ offset: 0, bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] }]], // PNG header
]);

// Upload directory name (relative to project root, NOT publicly served)
export const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads/driver-documents';

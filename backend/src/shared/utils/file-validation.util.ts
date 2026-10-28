import * as fs from 'fs';
import {
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  BLOCKED_EXTENSIONS,
  MAX_FILE_SIZE,
  FILE_SIGNATURES,
  VALID_DOCUMENT_TYPES,
} from '../../config/upload.config';

/**
 * Validates that the file extension is explicitly allowed and not blocked.
 */
export function isAllowedExtension(filename: string): boolean {
  const ext = getFileExtension(filename);
  if (!ext) return false;
  if (BLOCKED_EXTENSIONS.includes(ext)) return false;
  return ALLOWED_EXTENSIONS.includes(ext);
}

/**
 * Validates that the MIME type is in the allowed list.
 */
export function isAllowedMimeType(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.includes(mimeType);
}

/**
 * Checks whether a file extension belongs to a dangerous/executable type.
 */
export function isDangerousExtension(filename: string): boolean {
  const ext = getFileExtension(filename);
  if (!ext) return false;
  return BLOCKED_EXTENSIONS.includes(ext);
}

/**
 * Validates the document type against known valid types.
 */
export function isValidDocumentType(documentType: string): boolean {
  return VALID_DOCUMENT_TYPES.includes(documentType);
}

/**
 * Validates the file size against the configured maximum.
 */
export function isWithinSizeLimit(fileSize: number): boolean {
  return fileSize > 0 && fileSize <= MAX_FILE_SIZE;
}

/**
 * Verifies file content by checking magic bytes (file signatures)
 * against the declared MIME type. This prevents MIME spoofing.
 */
export function verifyFileSignature(filePath: string, declaredMimeType: string): boolean {
  if (!filePath || typeof filePath !== 'string' || !fs.existsSync(filePath)) {
    return false;
  }

  const signatures = FILE_SIGNATURES.get(declaredMimeType);
  if (!signatures) {
    // No known signature for this MIME type — reject as unverifiable
    return false;
  }

  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(16);
    fs.readSync(fd, buffer, 0, 16, 0);

    return signatures.some((sig) => {
      for (let i = 0; i < sig.bytes.length; i++) {
        if (buffer[sig.offset + i] !== sig.bytes[i]) {
          return false;
        }
      }
      return true;
    });
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Silently ignore close errors
      }
    }
  }
}

/**
 * Extracts the lowercase file extension from a filename.
 * Handles path traversal by only taking the basename.
 */
export function getFileExtension(filename: string): string {
  // Extract only the basename to prevent path traversal
  const basename = filename.replace(/^.*[\\/]/, '');
  const lastDot = basename.lastIndexOf('.');
  if (lastDot === -1 || lastDot === basename.length - 1) return '';
  return basename.substring(lastDot + 1).toLowerCase();
}

/**
 * Sanitizes the original filename by removing path traversal characters
 * and other dangerous sequences. Used only for metadata storage.
 */
export function sanitizeOriginalFilename(filename: string): string {
  return filename
    .replace(/^.*[\\/]/, '')   // Remove path components
    .replace(/\.\./g, '')      // Remove directory traversal
    .replace(/[<>:"|?*\x00-\x1f]/g, '_')  // Replace dangerous chars
    .trim();
}

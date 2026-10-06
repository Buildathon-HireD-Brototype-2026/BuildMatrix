/**
 * Utility to recursively sanitize log data, stripping sensitive fields
 * such as passwords, tokens, secrets, OTPs, and private document URLs.
 */

const SENSITIVE_KEYS = [
  'password',
  'password_hash',
  'pass',
  'secret',
  'jwt_secret',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'otp',
  'otp_code',
  'document_url',
  'aadhaar',
  'pan',
  'credit_card',
];

export function sanitizeLogData(data: any): any {
  if (data === null || data === undefined) return data;
  if (typeof data !== 'object') return data;

  if (Array.isArray(data)) {
    return data.map(sanitizeLogData);
  }

  const sanitized: Record<string, any> = {};
  for (const key of Object.keys(data)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_KEYS.some((k) => lowerKey.includes(k))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof data[key] === 'object' && data[key] !== null) {
      sanitized[key] = sanitizeLogData(data[key]);
    } else {
      sanitized[key] = data[key];
    }
  }

  return sanitized;
}

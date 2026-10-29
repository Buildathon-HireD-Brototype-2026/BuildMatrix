import * as crypto from 'crypto';

// Human-friendly alphabet excluding confusing characters: 0/O, 1/I/L
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/**
 * Generates an unguessable, human-friendly public reference code.
 * Example output: ORD-9K2M4X, TRP-7B3P1Q, INV-4X8N2K, STM-8Z966K
 */
export function generateReferenceCode(prefix: string, length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return prefix ? `${prefix.toUpperCase()}-${code}` : code;
}

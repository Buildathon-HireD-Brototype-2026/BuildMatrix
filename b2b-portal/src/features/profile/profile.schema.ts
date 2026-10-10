import { z } from 'zod';
import type { CompanyProfile } from '../../types/companyProfile';

export type { ProfileValues } from '../../types/companyProfile';

export function profileSchema(current: CompanyProfile) {
  return z.object({
    name: z.string().trim().min(1, 'Enter your company name.').max(255, 'Company name must be 255 characters or fewer.'),
    contact_name: z.string().trim().max(255, 'Contact name must be 255 characters or fewer.'),
    phone: z.string().trim().max(50, 'Phone number must be 50 characters or fewer.').refine((value) => {
      if (!value) return true;
      const digits = value.replace(/\D/g, '');
      return /^\+?[\d\s().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
    }, 'Enter a valid phone number with 7 to 15 digits.'),
    address: z.string().trim(),
  }).superRefine((values, context) => {
    // The current API preserves the old value when an empty string is sent.
    for (const field of ['contact_name', 'phone', 'address'] as const) {
      if (current[field]?.trim() && !values[field]) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'This saved value cannot be cleared. Enter a replacement or keep the current value.',
        });
      }
    }
  });
}

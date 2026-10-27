import { z } from 'zod';

const indianPhoneRegex = /^(?:\+91|91)?\s*[6-9]\d{9}$/;

export const createCompanySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Company name is required.')
      .max(100, 'Company name cannot exceed 100 characters.'),
    contact_name: z
      .string()
      .trim()
      .min(1, 'Contact person name is required.')
      .max(100, 'Contact person name cannot exceed 100 characters.'),
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Please enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .min(1, 'Phone number is required.')
      .refine(
        (val) => indianPhoneRegex.test(val.replace(/\s+/g, '')),
        'Please enter a valid 10-digit Indian phone number starting with 6, 7, 8, or 9.'
      ),
    address: z
      .string()
      .trim()
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(100, 'Password cannot exceed 100 characters.')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
      .regex(/\d/, 'Password must contain at least one number.'),
    driver_share_percent: z
      .number({ message: 'Driver share percentage is mandatory when adding a company.' })
      .min(0, 'Driver share must be at least 0%.')
      .max(100, 'Driver share cannot exceed 100%.'),
    platform_share_percent: z
      .number({ message: 'Platform share percentage is mandatory when adding a company.' })
      .min(0, 'Platform share must be at least 0%.')
      .max(100, 'Platform share cannot exceed 100%.')
      .optional(),
    company_share_percent: z
      .number({ message: 'Platform share must be a valid number.' })
      .min(0, 'Platform share must be at least 0%.')
      .max(100, 'Platform share cannot exceed 100%.')
      .optional(),
  })
  .refine(
    (data) => {
      const pShare = data.platform_share_percent ?? data.company_share_percent;
      return pShare !== undefined && pShare !== null;
    },
    {
      message: 'Platform share percentage is mandatory when adding a company.',
      path: ['platform_share_percent'],
    }
  )
  .refine(
    (data) => {
      const pShare = data.platform_share_percent ?? data.company_share_percent;
      if (pShare === undefined || pShare === null || data.driver_share_percent === undefined || data.driver_share_percent === null) {
        return true; // Already caught by individual field requirements
      }
      const sum = data.driver_share_percent + pShare;
      return Math.round(sum) === 100;
    },
    {
      message: 'Driver share and platform share must equal 100%.',
      path: ['split'],
    }
  );

export const updateCompanySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Company name is required.'),
    contact_name: z
      .string()
      .trim()
      .min(1, 'Contact person name is required.'),
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Please enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .min(1, 'Phone number is required.')
      .refine(
        (val) => indianPhoneRegex.test(val.replace(/\s+/g, '')),
        'Please enter a valid 10-digit Indian phone number starting with 6, 7, 8, or 9.'
      ),
    address: z
      .string()
      .trim()
      .optional()
      .or(z.literal('')),
    status: z
      .enum(['onboarding', 'under_review', 'verified', 'active', 'inactive', 'suspended'])
      .optional(),
    driver_share_percent: z
      .number({ message: 'Driver share must be a valid number.' })
      .min(0, 'Driver share must be at least 0%.')
      .max(100, 'Driver share cannot exceed 100%.')
      .optional(),
    platform_share_percent: z
      .number({ message: 'Platform share must be a valid number.' })
      .min(0, 'Platform share must be at least 0%.')
      .max(100, 'Platform share cannot exceed 100%.')
      .optional(),
    company_share_percent: z
      .number({ message: 'Platform share must be a valid number.' })
      .min(0, 'Platform share must be at least 0%.')
      .max(100, 'Platform share cannot exceed 100%.')
      .optional(),
  })
  .refine(
    (data) => {
      if (
        data.driver_share_percent !== undefined &&
        (data.platform_share_percent !== undefined || data.company_share_percent !== undefined)
      ) {
        const pShare = data.platform_share_percent ?? data.company_share_percent!;
        return Math.round(data.driver_share_percent + pShare) === 100;
      }
      return true;
    },
    {
      message: 'Driver share and platform share must equal 100%.',
      path: ['split'],
    }
  );

export type CreateCompanyFormValues = z.infer<typeof createCompanySchema>;
export type UpdateCompanyFormValues = z.infer<typeof updateCompanySchema>;

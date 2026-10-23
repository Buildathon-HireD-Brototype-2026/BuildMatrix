import { z } from 'zod';

export interface ManualOrderFormValues {
  company_id: number | '';
  pickup_location: string;
  drop_location: string;
  requested_date: string;
  requested_time: string;
  vehicle_type: string;
  passenger_count: number | string;
  contact_person: string;
  contact_phone: string;
  receiver_phone: string;
  notes: string;
  estimated_amount: number | string;
}

export const initialManualOrderValues: ManualOrderFormValues = {
  company_id: '',
  pickup_location: '',
  drop_location: '',
  requested_date: '',
  requested_time: '',
  vehicle_type: '',
  passenger_count: 1,
  contact_person: '',
  contact_phone: '',
  receiver_phone: '',
  notes: '',
  estimated_amount: '',
};

export function localPickupDate(date: string, time: string): Date | null {
  if (!date || !time) return null;
  const cleanDate = date.trim();
  const cleanTime = time.trim();

  let year: number, month: number, day: number;

  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    [year, month, day] = cleanDate.split('-').map(Number);
  } else if (/^\d{2}-\d{2}-\d{4}$/.test(cleanDate)) {
    [day, month, year] = cleanDate.split('-').map(Number);
  } else {
    return null;
  }

  if (!/^\d{2}:\d{2}$/.test(cleanTime)) return null;
  const [hour, minute] = cleanTime.split(':').map(Number);

  const value = new Date(year, month - 1, day, hour, minute);
  if (
    year < 1000 ||
    value.getFullYear() !== year ||
    value.getMonth() !== month - 1 ||
    value.getDate() !== day ||
    value.getHours() !== hour ||
    value.getMinutes() !== minute
  ) {
    return null;
  }
  return value;
}

export function validatePickupDateTime(date: string, time: string): string | undefined {
  if (!date || !time) return undefined;
  const pickup = localPickupDate(date, time);
  if (!pickup) return 'Choose a valid pickup date and time in your time zone.';
  if (pickup.getTime() <= Date.now()) return 'Choose a pickup date and time in the future.';
  return undefined;
}

export const manualOrderSchema = z
  .object({
    company_id: z
      .union([z.number().positive('Please select a valid client company.'), z.string()])
      .refine((val) => Boolean(val && Number(val) > 0), {
        message: 'Please select a client company.',
      })
      .transform((val) => Number(val)),
    pickup_location: z
      .string()
      .trim()
      .min(1, 'Enter a pickup address.')
      .max(500, 'Pickup address cannot exceed 500 characters.'),
    drop_location: z
      .string()
      .trim()
      .min(1, 'Enter a drop location.')
      .max(500, 'Drop location cannot exceed 500 characters.'),
    requested_date: z
      .string()
      .min(1, 'Choose a pickup date.')
      .refine((val) => !val || localPickupDate(val, '12:00') !== null, 'Enter a valid pickup date.'),
    requested_time: z
      .string()
      .min(1, 'Choose a pickup time.')
      .refine((val) => !val || /^([01]\d|2[0-3]):[0-5]\d$/.test(val.slice(0, 5)), 'Enter a valid pickup time.'),
    vehicle_type: z
      .enum(['sedan', 'suv', 'van', 'bus', 'truck'])
      .or(z.literal(''))
      .optional()
      .default(''),
    passenger_count: z
      .union([
        z.number().int().min(1, 'At least 1 passenger is required.').max(100, 'Maximum passenger count is 100.'),
        z.string().transform((val, ctx) => {
          if (!val || !val.trim()) return 1;
          const num = Number(val.trim());
          if (!Number.isSafeInteger(num) || num < 1 || num > 100) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid passenger count (1-100).' });
            return z.NEVER;
          }
          return num;
        }),
      ])
      .optional()
      .default(1),
    contact_person: z.string().trim().max(255, 'Use 255 characters or fewer.').optional().default(''),
    contact_phone: z.string().trim().max(20, 'Use 20 characters or fewer.').optional().default(''),
    // Receiver phone field is optional and has no strict validation per requirement:
    receiver_phone: z.string().trim().max(50, 'Use 50 characters or fewer.').optional().default(''),
    notes: z.string().trim().max(1000, 'Use 1000 characters or fewer for notes.').optional().default(''),
    estimated_amount: z
      .union([
        z.number().min(0, 'Estimated amount cannot be negative.'),
        z.string().transform((val, ctx) => {
          if (!val || !val.trim()) return undefined;
          const num = Number(val.trim());
          if (isNaN(num) || num < 0) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid non-negative amount.' });
            return z.NEVER;
          }
          return num;
        }),
      ])
      .optional(),
  })
  .superRefine((values, context) => {
    if (!values.requested_date || !values.requested_time) return;
    const err = validatePickupDateTime(values.requested_date, values.requested_time);
    if (err) {
      context.addIssue({ code: 'custom', path: ['requested_time'], message: err });
    }
  });

export type ValidatedManualOrder = z.infer<typeof manualOrderSchema>;

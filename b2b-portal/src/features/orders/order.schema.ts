import { z } from 'zod';
import type { CreateCompanyOrderRequest, OrderValues } from './types';

export const initialOrderValues: OrderValues = {
  pickup_location: '',
  drop_location: '',
  requested_date: '',
  requested_time: '',
  vehicle_type: '',
  passenger_count: '',
  contact_person: '',
  contact_phone: '',
  receiver_phone: '',
  notes: '',
};

// datetime-local values have no offset. Convert from the user's local time exactly once.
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

export const orderSchema = z.object({
  pickup_location: z.string().trim().min(1, 'Enter a pickup address.').max(500, 'Use 500 characters or fewer for the pickup address.'),
  drop_location: z.string().trim().min(1, 'Enter a drop location.').max(500, 'Use 500 characters or fewer for the drop location.'),
  requested_date: z.string().min(1, 'Choose a pickup date.').refine(value => !value || localPickupDate(value, '12:00') !== null, 'Enter a valid pickup date.'),
  requested_time: z.string().min(1, 'Choose a pickup time.').refine(value => !value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value.slice(0, 5)), 'Enter a valid pickup time.'),
  vehicle_type: z.enum(['sedan', 'suv', 'van', 'bus', 'truck']).or(z.literal('')).optional().default(''),
  passenger_count: z.union([
    z.number().int().min(1, 'At least 1 passenger is required.').max(2147483647, 'Maximum passenger count is 2147483647.'),
    z.string().transform((val, ctx) => {
      if (!val || !val.trim()) return undefined;
      const clean = val.trim();
      if (!/^\d+$/.test(clean)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid passenger count (minimum 1).' });
        return z.NEVER;
      }
      const num = Number(clean);
      if (!Number.isSafeInteger(num) || num < 1 || num > 2147483647) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid passenger count (minimum 1).' });
        return z.NEVER;
      }
      return num;
    }),
  ]).optional(),
  contact_person: z.string().trim().max(255, 'Use 255 characters or fewer.').optional().default(''),
  contact_phone: z.string().trim().max(20, 'Use 20 characters or fewer.').optional().default(''),
  receiver_phone: z.string().trim().max(20, 'Use 20 characters or fewer.').optional().default(''),
  notes: z.string().trim().max(1000, 'Use 1000 characters or fewer for the notes.').optional().default(''),
}).superRefine((values, context) => {
  if (!values.requested_date || !values.requested_time) return;
  const err = validatePickupDateTime(values.requested_date, values.requested_time);
  if (err) {
    context.addIssue({ code: 'custom', path: ['requested_time'], message: err });
  }
});

export function toOrderRequest(
  values: OrderValues,
  estimate?: { distance_km: number; duration_minutes: number } | null,
): CreateCompanyOrderRequest {
  const valid = orderSchema.parse(values);
  const body: CreateCompanyOrderRequest = {
    pickup_location: valid.pickup_location,
    drop_location: valid.drop_location,
    scheduled_at: localPickupDate(valid.requested_date, valid.requested_time)!.toISOString(),
  };
  if (valid.vehicle_type) body.vehicle_type = valid.vehicle_type;
  if (valid.passenger_count) body.passenger_count = valid.passenger_count;
  if (valid.contact_person) body.contact_person = valid.contact_person;
  if (valid.contact_phone) body.contact_phone = valid.contact_phone;
  if (valid.receiver_phone) body.receiver_phone = valid.receiver_phone;
  if (valid.notes) body.notes = valid.notes;

  // Pass read-only estimates — admin can override on the accept screen
  if (estimate?.distance_km)      body.estimated_distance_km      = estimate.distance_km;
  if (estimate?.duration_minutes) body.estimated_duration_minutes = estimate.duration_minutes;
  return body;
}

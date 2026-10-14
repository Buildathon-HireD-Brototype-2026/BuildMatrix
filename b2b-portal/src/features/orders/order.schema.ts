import { z } from 'zod';
import type { CreateCompanyOrderRequest, OrderValues } from './types';

export const initialOrderValues: OrderValues = {
  pickup_location: '', drop_location: '', requested_date: '', requested_time: '',
  vehicle_type: '', notes: '',
};

// datetime-local values have no offset. Convert from the user's local time exactly once.
export function localPickupDate(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const value = new Date(year, month - 1, day, hour, minute);
  if (year < 1000 || value.getFullYear() !== year || value.getMonth() !== month - 1 ||
      value.getDate() !== day || value.getHours() !== hour || value.getMinutes() !== minute) return null;
  return value;
}

export const orderSchema = z.object({
  pickup_location: z.string().trim().min(1, 'Enter a pickup address.').max(500, 'Use 500 characters or fewer for the pickup address.'),
  drop_location: z.string().trim().min(1, 'Enter a delivery address.').max(500, 'Use 500 characters or fewer for the delivery address.'),
  requested_date: z.string().min(1, 'Choose a pickup date.').refine(value => !value || localPickupDate(value, '12:00') !== null, 'Enter a valid pickup date.'),
  requested_time: z.string().min(1, 'Choose a pickup time.').refine(value => !value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), 'Enter a valid pickup time.'),
  vehicle_type: z.string().trim().min(1, 'Enter a vehicle type or model name.').max(100, 'Use 100 characters or fewer for the vehicle type.'),
  notes: z.string().trim().max(1000, 'Use 1000 characters or fewer for the notes.'),
}).superRefine((values, context) => {
  if (!values.requested_date || !values.requested_time) return;
  const pickup = localPickupDate(values.requested_date, values.requested_time);
  if (!pickup) context.addIssue({ code: 'custom', path: ['requested_time'], message: 'Choose a valid pickup date and time in your time zone.' });
  else if (pickup.getTime() <= Date.now()) context.addIssue({ code: 'custom', path: ['requested_time'], message: 'Choose a pickup date and time in the future.' });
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
  for (const field of ['vehicle_type', 'notes'] as const) {
    if (valid[field]) body[field] = valid[field];
  }
  // Pass read-only estimates — admin can override on the accept screen
  if (estimate?.distance_km)      body.estimated_distance_km      = estimate.distance_km;
  if (estimate?.duration_minutes) body.estimated_duration_minutes = estimate.duration_minutes;
  return body;
}

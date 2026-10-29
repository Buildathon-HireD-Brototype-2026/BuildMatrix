import axios from 'axios';
import { ZodError } from 'zod';
import { errorMessage } from '../../utils/errors';
import type { OrderFieldErrors } from './types';

export function orderSubmissionError(error: unknown): { message: string; fields: OrderFieldErrors } {
  const fields: OrderFieldErrors = {};
  if (error instanceof ZodError) {
    for (const issue of error.issues) {
      const field = issue.path[0] as keyof OrderFieldErrors;
      if (field && !fields[field]) fields[field] = issue.message;
    }
    return { message: 'Check the highlighted fields and try again.', fields };
  }
  if (axios.isAxiosError(error) && !error.response) {
    return { message: 'We could not confirm your order. Check your connection and My Orders before trying again. Your entries are still here.', fields };
  }
  const message = errorMessage(error);
  if (axios.isAxiosError(error) && [400, 422].includes(error.response?.status ?? 0)) {
    // Nest's validation filter joins field messages with semicolons.
    const aliases: [keyof OrderFieldErrors, RegExp][] = [
      ['pickup_location', /pickup_location|pickup address/i],
      ['drop_location', /drop_location|drop\/delivery address|delivery address|drop location|drop address/i],
      ['requested_date', /requested_date/i],
      ['requested_time', /scheduled_at|requested_time|scheduled pickup/i],
      ['vehicle_type', /vehicle_type/i],
      ['passenger_count', /passenger_count|passenger/i],
      ['contact_person', /contact_person|contact name|contact_name/i],
      ['contact_phone', /contact_phone|contact number|contact_phone/i],
      ['receiver_phone', /receiver_phone|receiver phone/i],
      ['notes', /\bnotes\b/i],
    ];
    const rawMessage = error.response?.data?.error?.message ?? error.response?.data?.message;
    const messages: string[] = Array.isArray(rawMessage) ? rawMessage.filter((item): item is string => typeof item === 'string') : message.split(';');
    for (const item of messages) {
      for (const [field, pattern] of aliases) {
        if (pattern.test(item) && !fields[field]) fields[field] = item.trim();
      }
    }
    if (Object.keys(fields).length > 0) {
      return { message: 'Check the highlighted fields and try again.', fields };
    }
  }
  return { message, fields };
}

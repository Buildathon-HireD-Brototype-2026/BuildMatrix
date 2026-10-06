import axios from 'axios';
import { ZodError } from 'zod';

export function errorMessage(error: unknown): string {
  if (error instanceof ZodError) return error.issues[0]?.message || 'Check the form fields and try again.';
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'Unable to reach the server. Check your connection and try again.';
    if (error.response.status === 429) return 'Too many attempts. Please wait and try again.';
    if (error.response.status >= 500) return 'The service is temporarily unavailable. Please try again later.';
    const message = error.response.data?.error?.message ?? error.response.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && message.every(item => typeof item === 'string')) return message.join(' ');
    return 'Your request could not be completed. Please try again.';
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

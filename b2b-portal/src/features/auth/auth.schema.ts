import { z } from 'zod';

const email = z.string().trim().min(1, 'Enter your company email.').email('Enter a valid email address.').max(254, 'Email must be 254 characters or fewer.');

export const loginSchema = z.object({
  email,
  // Match the existing company login DTO without changing existing passwords.
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  email,
  verificationMethod: z.enum(['otp', 'token']),
  verificationCode: z.string().trim().min(1, 'Enter the OTP or reset token from your email.').max(2048, 'The reset token is too long.'),
  newPassword: z.string().min(8, 'Use at least 8 characters for your new password.').max(100, 'Use 100 characters or fewer.'),
  confirmPassword: z.string().min(1, 'Confirm your new password.'),
}).superRefine((values, context) => {
  if (values.verificationMethod === 'otp' && !/^\d{6}$/.test(values.verificationCode)) {
    context.addIssue({ code: 'custom', path: ['verificationCode'], message: 'Enter the 6-digit OTP from your email.' });
  }
  if (values.verificationMethod === 'token' && /\s/.test(values.verificationCode)) {
    context.addIssue({ code: 'custom', path: ['verificationCode'], message: 'Enter the reset token without spaces.' });
  }
  if (!values.newPassword.trim()) {
    context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Your password cannot contain only spaces.' });
  }
  if (values.newPassword.length >= 8) {
    if (!/[A-Z]/.test(values.newPassword)) {
      context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Include at least one uppercase letter (A-Z).' });
    }
    if (!/[a-z]/.test(values.newPassword)) {
      context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Include at least one lowercase letter (a-z).' });
    }
    if (!/\d/.test(values.newPassword)) {
      context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Include at least one number (0-9).' });
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(values.newPassword)) {
      context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Include at least one special character (e.g. !@#$%^&*).' });
    }
  }
  if (values.newPassword !== values.confirmPassword) {
    context.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match.' });
  }
});

export type LoginValues = z.infer<typeof loginSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

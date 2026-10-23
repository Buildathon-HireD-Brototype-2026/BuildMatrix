import { z } from "zod";

export const forgotPasswordSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "Please enter a valid 10-digit phone number."),

    otp: z
      .string()
      .trim()
      .length(6, "OTP must be 6 digits.")
      .regex(/^\d{6}$/, "OTP must be 6 digits."),

    newPassword: z
      .string()
      .trim()
      .min(8, "Password must be at least 8 characters.")
      .max(100, "Password cannot exceed 100 characters."),

    confirmPassword: z
      .string()
      .trim()
      .min(1, "Please confirm your password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

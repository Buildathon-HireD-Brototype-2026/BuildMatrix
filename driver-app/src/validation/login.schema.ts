import { z } from "zod";

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(
      /^\+?\d{10,15}$/,
      "Please enter a valid phone number (10 to 15 digits).",
    ),

  password: z
    .string()
    .trim()
    .min(1, "Please enter your password."),
});

export type LoginFormData = z.infer<
  typeof loginSchema
>;
import { z } from "zod";

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(
      /^\d{10}$/,
      "Please enter a valid 10-digit phone number.",
    ),

  password: z
    .string()
    .min(1, "Please enter your password."),
});

export type LoginFormData = z.infer<
  typeof loginSchema
>;
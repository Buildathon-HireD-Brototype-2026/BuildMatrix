import { z } from "zod";

export const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Name must be at least 3 characters.")
      .max(100, "Name cannot exceed 100 characters.")
      .regex(
        /^[a-zA-Z\s.'-]+$/,
        "Name can only contain letters, spaces, hyphens, and apostrophes.",
      )
      .refine(
        (val) => (val.match(/[a-zA-Z]/g) || []).length >= 2,
        "Name must contain at least 2 letters.",
      ),

    email: z
      .string()
      .trim()
      .min(1, "Email address is required.")
      .max(254, "Email cannot exceed 254 characters.")
      .email("Please enter a valid email address.")
      .regex(
        /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        "Please enter a valid email address with a domain (e.g. name@example.com).",
      ),

    password: z
      .string()
      .trim()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password is too long.")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter (A-Z).")
      .regex(/\d/, "Password must contain at least one number (0-9).")
      .regex(
        /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/,
        "Password must contain at least one symbol or special character.",
      ),

    confirmPassword: z
      .string()
      .trim()
      .min(1, "Please confirm your password."),
  })
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    },
  );

export type SignupFormData = z.infer<
  typeof signupSchema
>;
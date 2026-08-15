import { z } from "zod";

const bloodGroups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters long")
      .max(80, "Name cannot exceed 80 characters"),

    email: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .transform((value) => value.toLowerCase()),

    password: z
      .string()
      .min(8, "Password must be at least 8 characters long")
      .max(72, "Password cannot exceed 72 characters"),

    phone: z
      .string()
      .trim()
      .regex(
        /^\+?[0-9()\-\s]{7,20}$/,
        "Please provide a valid phone number"
      ),

    bloodGroup: z.enum(bloodGroups),
  })
  .strict();

  export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .transform((email) => email.toLowerCase()),

    password: z
      .string()
      .min(1, "Password is required")
      .max(72, "Password cannot exceed 72 characters"),
  })
  .strict();
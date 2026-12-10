import { z } from "zod";

import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import { USER_ROLES } from "../models/User.js";

export const profileUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters long")
      .max(80, "Name cannot exceed 80 characters")
      .optional(),

    phone: z
      .string()
      .trim()
      .regex(
        /^\+?[0-9()\-\s]{7,20}$/,
        "Please provide a valid phone number"
      )
      .optional(),

    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one profile field is required",
  });

export const userListQuerySchema = z
  .object({
    page: z.coerce
      .number()
      .int("Page must be a whole number")
      .min(1, "Page must be at least 1")
      .default(1),

    limit: z.coerce
      .number()
      .int("Limit must be a whole number")
      .min(1, "Limit must be at least 1")
      .max(100, "Limit cannot exceed 100")
      .default(20),

    role: z.enum(USER_ROLES).optional(),

    isActive: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),

    search: z
      .string()
      .trim()
      .max(100, "Search cannot exceed 100 characters")
      .optional(),
  })
  .strict();

export const updateUserStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

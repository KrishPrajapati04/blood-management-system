import { z } from "zod";

import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import {
  BLOOD_REQUEST_STATUSES,
  BLOOD_REQUEST_URGENCIES,
} from "../constants/bloodRequest.js";
export const createBloodRequestSchema = z
  .object({
    patientName: z
      .string()
      .trim()
      .min(2, "Patient name must contain at least 2 characters")
      .max(80, "Patient name cannot exceed 80 characters"),

    bloodGroup: z.enum(BLOOD_GROUPS),

    unitsRequested: z
      .number()
      .int("Requested units must be a whole number")
      .positive("Requested units must be greater than zero"),

    urgency: z
      .enum(BLOOD_REQUEST_URGENCIES)
      .default("NORMAL"),

    hospitalName: z
      .string()
      .trim()
      .min(2, "Hospital name must contain at least 2 characters")
      .max(120, "Hospital name cannot exceed 120 characters"),

    neededBy: z.coerce
      .date()
      .refine(
        (date) => {
          const today = new Date();

          today.setHours(0, 0, 0, 0);

          return date.getTime() >= today.getTime();
        },
        {
          message: "Needed-by date cannot be in the past",
        }
      ),
  })
  .strict();

export const approveBloodRequestSchema = z
  .object({
    adminNote: z
      .string()
      .trim()
      .min(1, "Admin note cannot be empty")
      .max(500, "Admin note cannot exceed 500 characters")
      .optional(),
  })
  .strict()
  .default({});

export const rejectBloodRequestSchema = z
  .object({
    adminNote: z
      .string()
      .trim()
      .min(3, "Rejection reason must contain at least 3 characters")
      .max(500, "Admin note cannot exceed 500 characters"),
  })
  .strict();

  export const myBloodRequestsQuerySchema = z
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
      .max(50, "Limit cannot exceed 50")
      .default(10),

    status: z
      .enum(BLOOD_REQUEST_STATUSES)
      .optional(),
  })
  .strict();
  export const adminBloodRequestsQuerySchema = z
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

    status: z
      .enum(BLOOD_REQUEST_STATUSES)
      .optional(),

    bloodGroup: z
      .enum(BLOOD_GROUPS)
      .optional(),

    urgency: z
      .enum(BLOOD_REQUEST_URGENCIES)
      .optional(),
  })
  .strict();

  export const fulfillBloodRequestSchema = z
  .object({})
  .strict()
  .default({});

  export const cancelBloodRequestSchema = z
  .object({
    cancellationReason: z
      .string()
      .trim()
      .min(
        3,
        "Cancellation reason must contain at least 3 characters"
      )
      .max(
        300,
        "Cancellation reason cannot exceed 300 characters"
      )
      .optional(),
  })
  .strict()
  .default({});
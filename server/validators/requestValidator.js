import { z } from "zod";

import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import { BLOOD_REQUEST_URGENCIES } from "../constants/bloodRequest.js";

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
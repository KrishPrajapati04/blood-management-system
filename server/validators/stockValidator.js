import { z } from "zod";
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";

import {
  STOCK_MOVEMENT_DIRECTIONS,
  STOCK_MOVEMENT_TYPES,
} from "../constants/stockMovement.js";

export const restockSchema = z
  .object({
    unitsToAdd: z
      .number()
      .int("Units to add must be a whole number")
      .positive("Units to add must be greater than zero"),
  })
  .strict();
  export const updateMinimumUnitsSchema = z
  .object({
    minimumUnits: z
      .number()
      .int("Minimum units must be a whole number")
      .min(0, "Minimum units cannot be negative"),
  })
  .strict();

  export const stockMovementQuerySchema = z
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

    bloodGroup: z.enum(BLOOD_GROUPS).optional(),

    type: z
      .enum(STOCK_MOVEMENT_TYPES)
      .optional(),

    direction: z
      .enum(STOCK_MOVEMENT_DIRECTIONS)
      .optional(),
  })
  .strict();
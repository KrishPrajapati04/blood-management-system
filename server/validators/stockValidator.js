import { z } from "zod";

export const restockSchema = z
  .object({
    unitsToAdd: z
      .number()
      .int("Units to add must be a whole number")
      .positive("Units to add must be greater than zero"),
  })
  .strict();
import BloodStock from "../models/BloodStock.js";
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";

export const seedBloodStockRecords = async () => {
  const operations = BLOOD_GROUPS.map((bloodGroup) => ({
    updateOne: {
      filter: { bloodGroup },

      update: {
        $setOnInsert: {
          bloodGroup,
          units: 0,
          minimumUnits: 5,
        },
      },

      upsert: true,
    },
  }));

  const result = await BloodStock.bulkWrite(
    operations,
    {
      ordered: false,
    }
  );

  return {
    created: result.upsertedCount,
    existing: result.matchedCount,
  };
};
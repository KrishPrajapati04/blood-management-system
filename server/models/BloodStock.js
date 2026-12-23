import mongoose from "mongoose";

import { BLOOD_GROUPS } from "../constants/bloodGroups.js";

const bloodStockSchema = new mongoose.Schema(
  {
    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: {
        values: BLOOD_GROUPS,
        message: "{VALUE} is not a valid blood group",
      },
      unique: true,
      immutable: true,
    },

    units: {
      type: Number,
      required: [true, "Blood units are required"],
      default: 0,
      min: [0, "Blood units cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Blood units must be a whole number",
      },
    },

    minimumUnits: {
      type: Number,
      default: 5,
      min: [0, "Minimum units cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Minimum units must be a whole number",
      },
    },

    lastRestockedAt: {
      type: Date,
      default: null,
    },

    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
    },
    toObject: {
      virtuals: true,
    },
  }
);

bloodStockSchema.virtual("status").get(function () {
  if (this.units === 0) {
    return "out_of_stock";
  }

  if (this.units <= this.minimumUnits) {
    return "low_stock";
  }

  return "available";
});

const BloodStock = mongoose.model(
  "BloodStock",
  bloodStockSchema
);

export default BloodStock;
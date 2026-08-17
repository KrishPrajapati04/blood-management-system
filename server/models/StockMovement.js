import mongoose from "mongoose";

import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import {
  STOCK_MOVEMENT_DIRECTIONS,
  STOCK_MOVEMENT_TYPES,
} from "../constants/stockMovement.js";

const stockMovementSchema = new mongoose.Schema(
  {
    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: {
        values: BLOOD_GROUPS,
        message: "{VALUE} is not a valid blood group",
      },
    },

    type: {
      type: String,
      required: [true, "Movement type is required"],
      enum: {
        values: STOCK_MOVEMENT_TYPES,
        message: "{VALUE} is not a valid stock movement type",
      },
    },

    direction: {
      type: String,
      required: [true, "Movement direction is required"],
      enum: {
        values: STOCK_MOVEMENT_DIRECTIONS,
        message: "{VALUE} is not a valid stock movement direction",
      },
    },

    units: {
      type: Number,
      required: [true, "Movement units are required"],
      min: [1, "Movement units must be greater than zero"],
      validate: {
        validator: Number.isInteger,
        message: "Movement units must be a whole number",
      },
    },

    balanceAfter: {
      type: Number,
      required: [true, "Balance after movement is required"],
      min: [0, "Balance after movement cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Balance after movement must be a whole number",
      },
    },

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Movement performer is required"],
    },

    relatedRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BloodRequest",
      default: null,
    },

    note: {
      type: String,
      trim: true,
      maxlength: [
        250,
        "Movement note cannot exceed 250 characters",
      ],
      default: null,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
  }
);

stockMovementSchema.index({
  bloodGroup: 1,
  createdAt: -1,
});

stockMovementSchema.index({
  performedBy: 1,
  createdAt: -1,
});

stockMovementSchema.set("toJSON", {
  transform: function (_document, returnedObject) {
    delete returnedObject.__v;

    return returnedObject;
  },
});

const StockMovement =
  mongoose.models.StockMovement ||
  mongoose.model(
    "StockMovement",
    stockMovementSchema
  );


export default StockMovement;
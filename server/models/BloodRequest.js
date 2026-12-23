import mongoose from "mongoose";

import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import {
  BLOOD_REQUEST_STATUSES,
  BLOOD_REQUEST_URGENCIES,
} from "../constants/bloodRequest.js";

const bloodRequestSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Requester is required"],
      index: true,
    },

    patientName: {
      type: String,
      required: [true, "Patient name is required"],
      trim: true,
      minlength: [2, "Patient name must contain at least 2 characters"],
      maxlength: [80, "Patient name cannot exceed 80 characters"],
    },

    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: {
        values: BLOOD_GROUPS,
        message: "{VALUE} is not a valid blood group",
      },
    },

    unitsRequested: {
      type: Number,
      required: [true, "Requested units are required"],
      min: [1, "Requested units must be greater than zero"],
      validate: {
        validator: Number.isInteger,
        message: "Requested units must be a whole number",
      },
    },

    urgency: {
      type: String,
      enum: {
        values: BLOOD_REQUEST_URGENCIES,
        message: "{VALUE} is not a valid urgency",
      },
      default: "NORMAL",
    },

    hospitalName: {
      type: String,
      required: [true, "Hospital name is required"],
      trim: true,
      minlength: [2, "Hospital name must contain at least 2 characters"],
      maxlength: [120, "Hospital name cannot exceed 120 characters"],
    },

    neededBy: {
      type: Date,
      required: [true, "Required date is required"],
    },

    status: {
      type: String,
      enum: {
        values: BLOOD_REQUEST_STATUSES,
        message: "{VALUE} is not a valid request status",
      },
      default: "PENDING",
      index: true,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    fulfilledAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },

    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [300, "Cancellation reason cannot exceed 300 characters"],
      default: null,
    },

    adminNote: {
      type: String,
      trim: true,
      maxlength: [500, "Admin note cannot exceed 500 characters"],
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

bloodRequestSchema.index({
  status: 1,
  createdAt: -1,
});

bloodRequestSchema.index({
  bloodGroup: 1,
  status: 1,
});

bloodRequestSchema.index({
  requester: 1,
  createdAt: -1,
});

bloodRequestSchema.set("toJSON", {
  transform: function (_document, returnedObject) {
    delete returnedObject.__v;

    return returnedObject;
  },
});

const BloodRequest =
  mongoose.models.BloodRequest ||
  mongoose.model("BloodRequest", bloodRequestSchema);

export default BloodRequest;

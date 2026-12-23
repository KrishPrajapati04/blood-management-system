import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import app from "../app.js";

import User from "../models/User.js";
import BloodRequest from "../models/BloodRequest.js";
import BloodStock from "../models/BloodStock.js";
import StockMovement from "../models/StockMovement.js";
import Notification from "../models/Notification.js";

import generateAccessToken from "../utils/generateToken.js";

let mongoServer;

let user;
let otherUser;
let admin;

let userToken;
let otherUserToken;
let adminToken;

let pendingRequest;

const futureDate = () => {
  const date = new Date();

  date.setDate(date.getDate() + 5);

  return date;
};

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-request-cancel-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN =
    "1h";

  mongoServer =
    await MongoMemoryServer.create();

  await mongoose.connect(
    mongoServer.getUri()
  );
});

beforeEach(async () => {
  user = await User.create({
    name: "Cancellation User",
    email: "canceluser@example.com",
    password: "Password123",
    phone: "+919876543210",
    bloodGroup: "O+",
  });

  otherUser = await User.create({
    name: "Other Cancellation User",
    email: "othercancel@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "A+",
  });

  admin = await User.create({
    name: "Cancellation Admin",
    email: "canceladmin@example.com",
    password: "Password123",
    phone: "+919876543212",
    role: "admin",
  });

  userToken =
    generateAccessToken(user._id);

  otherUserToken =
    generateAccessToken(otherUser._id);

  adminToken =
    generateAccessToken(admin._id);

  await BloodStock.create({
    bloodGroup: "O+",
    units: 10,
    minimumUnits: 5,
  });

  pendingRequest =
    await BloodRequest.create({
      requester: user._id,
      patientName: "Cancellation Patient",
      bloodGroup: "O+",
      unitsRequested: 2,
      urgency: "NORMAL",
      hospitalName:
        "Cancellation Hospital",
      neededBy: futureDate(),
    });
});

afterEach(async () => {
  await StockMovement.deleteMany({});
  await Notification.deleteMany({});
  await BloodRequest.deleteMany({});
  await BloodStock.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe(
  "PATCH /api/v1/requests/:requestId/cancel",
  () => {
    it("should allow a user to cancel their pending request", async () => {
      const response = await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({
          cancellationReason:
            "Blood is no longer required.",
        })
        .expect(200);

      expect(
        response.body.data.request.status
      ).toBe("CANCELLED");

      expect(
        response.body.data.request.cancelledAt
      ).not.toBeNull();

      const notifications = await Notification.find({
        type: "REQUEST_CANCELLED",
      });

      expect(notifications).toHaveLength(1);
      expect(notifications[0].recipient.toString()).toBe(admin._id.toString());
      expect(notifications[0].relatedRequest.toString()).toBe(pendingRequest._id.toString());
      expect(await Notification.countDocuments({ recipient: user._id })).toBe(0);

      expect(
        response.body.data.request
          .cancellationReason
      ).toBe(
        "Blood is no longer required."
      );
    });

    it("should allow cancellation without a reason", async () => {
      const response = await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(200);

      expect(
        response.body.data.request.status
      ).toBe("CANCELLED");

      expect(
        response.body.data.request
          .cancellationReason
      ).toBeNull();
    });

    it("should allow the owner to cancel an approved request", async () => {
      pendingRequest.status = "APPROVED";
      pendingRequest.reviewedBy = admin._id;
      pendingRequest.reviewedAt = new Date();

      await pendingRequest.save();

      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(200);

      const bloodRequest =
        await BloodRequest.findById(
          pendingRequest._id
        );

      expect(bloodRequest.status).toBe(
        "CANCELLED"
      );
    });

    it("should not change blood stock when cancelling", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(200);

      const stock =
        await BloodStock.findOne({
          bloodGroup: "O+",
        });

      expect(stock.units).toBe(10);
    });

    it("should not create a stock movement when cancelling", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(200);

      expect(
        await StockMovement.countDocuments()
      ).toBe(0);
    });

    it("should not allow another user to cancel the request", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${otherUserToken}`
        )
        .send({})
        .expect(404);

      const bloodRequest =
        await BloodRequest.findById(
          pendingRequest._id
        );

      expect(bloodRequest.status).toBe(
        "PENDING"
      );
    });

    it("should reject cancellation by an admin", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(403);
    });

    it("should reject unauthenticated cancellation", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .send({})
        .expect(401);
    });

    it("should reject cancellation of a rejected request", async () => {
      pendingRequest.status = "REJECTED";
      pendingRequest.reviewedBy = admin._id;
      pendingRequest.reviewedAt = new Date();

      await pendingRequest.save();

      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(409);
    });

    it("should reject cancellation of a fulfilled request", async () => {
      pendingRequest.status = "FULFILLED";
      pendingRequest.reviewedBy = admin._id;
      pendingRequest.reviewedAt = new Date();
      pendingRequest.fulfilledAt =
        new Date();

      await pendingRequest.save();

      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(409);
    });

    it("should not cancel the same request twice", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(200);

      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(409);
    });

    it("should reject invalid request IDs", async () => {
      await request(app)
        .patch(
          "/api/v1/requests/not-valid/cancel"
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(400);
    });

    it("should return 404 for a missing request", async () => {
      const missingId =
        new mongoose.Types.ObjectId();

      await request(app)
        .patch(
          `/api/v1/requests/${missingId}/cancel`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(404);
    });
  }
);
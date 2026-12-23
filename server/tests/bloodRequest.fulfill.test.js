import mongoose from "mongoose";
import request from "supertest";

import {
  MongoMemoryReplSet,
} from "mongodb-memory-server";

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import app from "../app.js";

import User from "../models/User.js";
import BloodRequest from "../models/BloodRequest.js";
import BloodStock from "../models/BloodStock.js";
import Notification from "../models/Notification.js";
import StockMovement from "../models/StockMovement.js";

import generateAccessToken from "../utils/generateToken.js";

let mongoReplSet;

let admin;
let normalUser;

let adminToken;
let userToken;

let approvedRequest;

const restockTime =
  new Date("2026-08-01T10:00:00Z");

const futureDate = () => {
  const date = new Date();

  date.setDate(date.getDate() + 5);

  return date;
};

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-fulfillment-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN =
    "1h";

  mongoReplSet =
    await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
      },
    });

  await mongoose.connect(
    mongoReplSet.getUri()
  );
});

beforeEach(async () => {
  admin = await User.create({
    name: "Fulfillment Admin",
    email: "fulfillmentadmin@example.com",
    password: "Password123",
    phone: "+919876543210",
    role: "admin",
  });

  normalUser = await User.create({
    name: "Fulfillment User",
    email: "fulfillmentuser@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "O+",
  });

  adminToken =
    generateAccessToken(admin._id);

  userToken =
    generateAccessToken(normalUser._id);

  await BloodStock.create({
    bloodGroup: "O+",
    units: 10,
    minimumUnits: 5,
    lastRestockedAt: restockTime,
  });

  approvedRequest =
    await BloodRequest.create({
      requester: normalUser._id,
      patientName: "Fulfillment Patient",
      bloodGroup: "O+",
      unitsRequested: 4,
      urgency: "URGENT",
      hospitalName:
        "Fulfillment Hospital",
      neededBy: futureDate(),

      status: "APPROVED",

      reviewedBy: admin._id,
      reviewedAt: new Date(),
    });
});

afterEach(async () => {
  vi.restoreAllMocks();

  await Notification.deleteMany({});
  await StockMovement.deleteMany({});
  await BloodRequest.deleteMany({});
  await BloodStock.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoReplSet) {
    await mongoReplSet.stop();
  }
});

describe(
  "PATCH /api/v1/requests/:requestId/fulfill",
  () => {
    it("alerts administrators when fulfillment creates low stock", async () => {
      await BloodStock.updateOne(
        { bloodGroup: "O+" },
        { $set: { units: 6 } }
      );

      await request(app)
        .patch(`/api/v1/requests/${approvedRequest._id}/fulfill`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({})
        .expect(200);

      const notifications = await Notification.find({
        type: "STOCK_LOW",
      });

      expect(notifications).toHaveLength(1);
      expect(notifications[0].recipient.toString()).toBe(admin._id.toString());
      expect(await Notification.countDocuments({
        recipient: normalUser._id,
        type: "STOCK_LOW",
      })).toBe(0);
    });

    it("alerts administrators when fulfillment creates out of stock", async () => {
      await BloodStock.updateOne(
        { bloodGroup: "O+" },
        { $set: { units: 4 } }
      );

      await request(app)
        .patch(`/api/v1/requests/${approvedRequest._id}/fulfill`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({})
        .expect(200);

      const notifications = await Notification.find({
        type: "STOCK_OUT",
      });

      expect(notifications).toHaveLength(1);
      expect(notifications[0].recipient.toString()).toBe(admin._id.toString());
      expect(await Notification.countDocuments({
        recipient: normalUser._id,
        type: "STOCK_OUT",
      })).toBe(0);
    });

    it("should allow an admin to fulfill an approved request", async () => {
      const response = await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(200);

      expect(
        response.body.data.request.status
      ).toBe("FULFILLED");

      expect(
        response.body.data.request.fulfilledAt
      ).not.toBeNull();

      const notifications = await Notification.find({
        relatedRequest: approvedRequest._id,
      });

      expect(notifications).toHaveLength(1);
      expect(notifications[0].type).toBe(
        "REQUEST_FULFILLED"
      );
      expect(notifications[0].title).toBe(
        "Blood Request Fulfilled"
      );
      expect(notifications[0].message).toBe(
        "Your request for 4 units of O+ blood has been fulfilled."
      );
      expect(
        notifications[0].recipient.toString()
      ).toBe(normalUser._id.toString());
      expect(
        notifications[0].relatedRequest.toString()
      ).toBe(approvedRequest._id.toString());
      expect(notifications[0].isRead).toBe(false);
    });

    it("should deduct requested units from blood stock", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(200);

      const stock =
        await BloodStock.findOne({
          bloodGroup: "O+",
        });

      expect(stock.units).toBe(6);
    });

    it("should create a request fulfillment stock movement", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(200);

      const movements =
        await StockMovement.find({
          relatedRequest:
            approvedRequest._id,
        });

      expect(movements).toHaveLength(1);

      const movement = movements[0];

      expect(movement.type).toBe(
        "REQUEST_FULFILLMENT"
      );

      expect(movement.direction).toBe(
        "OUT"
      );

      expect(movement.units).toBe(4);

      expect(
        movement.balanceAfter
      ).toBe(6);

      expect(
        movement.performedBy.toString()
      ).toBe(admin._id.toString());

      expect(
        movement.relatedRequest.toString()
      ).toBe(
        approvedRequest._id.toString()
      );
    });

    it("should record the admin as the last stock updater", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(200);

      const stock =
        await BloodStock.findOne({
          bloodGroup: "O+",
        });

      expect(
        stock.lastUpdatedBy.toString()
      ).toBe(admin._id.toString());
    });

    it("should not change lastRestockedAt during fulfillment", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(200);

      const stock =
        await BloodStock.findOne({
          bloodGroup: "O+",
        });

      expect(
        stock.lastRestockedAt.toISOString()
      ).toBe(restockTime.toISOString());
    });

    it("should reject fulfillment by a normal user", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${userToken}`
        )
        .send({})
        .expect(403);
    });

    it("should reject unauthenticated fulfillment", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .send({})
        .expect(401);
    });

    it("should reject fulfillment of a pending request", async () => {
      const pendingRequest =
        await BloodRequest.create({
          requester: normalUser._id,
          patientName: "Pending Patient",
          bloodGroup: "O+",
          unitsRequested: 2,
          hospitalName:
            "Pending Hospital",
          neededBy: futureDate(),
        });

      await request(app)
        .patch(
          `/api/v1/requests/${pendingRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(409);
    });

    it("should reject fulfillment when stock is insufficient and roll back request status", async () => {
      await BloodStock.updateOne(
        {
          bloodGroup: "O+",
        },
        {
          $set: {
            units: 2,
          },
        }
      );

      const response = await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(409);

      expect(response.body.message).toBe(
        "Insufficient blood stock to fulfill this request"
      );

      const bloodRequest =
        await BloodRequest.findById(
          approvedRequest._id
        );

      expect(bloodRequest.status).toBe(
        "APPROVED"
      );

      expect(
        bloodRequest.fulfilledAt
      ).toBeNull();

      const stock =
        await BloodStock.findOne({
          bloodGroup: "O+",
        });

      expect(stock.units).toBe(2);

      expect(
        await StockMovement.countDocuments()
      ).toBe(0);

      expect(
        await Notification.countDocuments()
      ).toBe(0);
    });

    it("should not fulfill the same request twice", async () => {
      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(200);

      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(409);

      const stock =
        await BloodStock.findOne({
          bloodGroup: "O+",
        });

      expect(stock.units).toBe(6);

      expect(
        await StockMovement.countDocuments({
          relatedRequest:
            approvedRequest._id,
        })
      ).toBe(1);

      expect(
        await Notification.countDocuments({
          relatedRequest: approvedRequest._id,
        })
      ).toBe(1);
    });

    it("should roll back request and stock if movement creation fails", async () => {
      vi.spyOn(
        StockMovement,
        "create"
      ).mockRejectedValueOnce(
        new Error(
          "Simulated movement failure"
        )
      );

      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(500);

      const bloodRequest =
        await BloodRequest.findById(
          approvedRequest._id
        );

      expect(bloodRequest.status).toBe(
        "APPROVED"
      );

      expect(
        bloodRequest.fulfilledAt
      ).toBeNull();

      const stock =
        await BloodStock.findOne({
          bloodGroup: "O+",
        });

      expect(stock.units).toBe(10);

      expect(
        await StockMovement.countDocuments()
      ).toBe(0);

      expect(
        await Notification.countDocuments()
      ).toBe(0);
    });

    it("should roll back everything if notification creation fails", async () => {
      vi.spyOn(
        Notification,
        "create"
      ).mockRejectedValueOnce(
        new Error(
          "Simulated notification failure"
        )
      );

      await request(app)
        .patch(
          `/api/v1/requests/${approvedRequest._id}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(500);

      const bloodRequest =
        await BloodRequest.findById(
          approvedRequest._id
        );

      expect(bloodRequest.status).toBe(
        "APPROVED"
      );
      expect(
        bloodRequest.fulfilledAt
      ).toBeNull();

      const stock = await BloodStock.findOne({
        bloodGroup: "O+",
      });

      expect(stock.units).toBe(10);
      expect(
        await StockMovement.countDocuments()
      ).toBe(0);
      expect(
        await Notification.countDocuments()
      ).toBe(0);
    });

    it("should reject invalid request IDs", async () => {
      await request(app)
        .patch(
          "/api/v1/requests/not-valid/fulfill"
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(400);
    });

    it("should return 404 for a missing request", async () => {
      const missingId =
        new mongoose.Types.ObjectId();

      await request(app)
        .patch(
          `/api/v1/requests/${missingId}/fulfill`
        )
        .set(
          "Authorization",
          `Bearer ${adminToken}`
        )
        .send({})
        .expect(404);
    });
  }
);

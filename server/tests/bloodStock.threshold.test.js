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
import BloodStock from "../models/BloodStock.js";
import Notification from "../models/Notification.js";
import generateAccessToken from "../utils/generateToken.js";
import { seedBloodStockRecords } from "../utils/seedBloodStockRecords.js";

let mongoServer;
let adminToken;
let userToken;
let adminUser;

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-threshold-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  adminUser = await User.create({
    name: "Threshold Admin",
    email: "thresholdadmin@example.com",
    password: "Password123",
    phone: "+919876543210",
    role: "admin",
  });

  const normalUser = await User.create({
    name: "Threshold User",
    email: "thresholduser@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "O+",
  });

  adminToken = generateAccessToken(adminUser._id);
  userToken = generateAccessToken(normalUser._id);

  await seedBloodStockRecords();
});

afterEach(async () => {
  await BloodStock.deleteMany({});
  await Notification.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe(
  "PATCH /api/v1/stocks/:bloodGroup/minimum-units",
  () => {
    it("alerts administrators when a threshold change creates low stock", async () => {
      await BloodStock.updateOne(
        { bloodGroup: "O+" },
        { $set: { units: 8 } }
      );

      await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ minimumUnits: 10 })
        .expect(200);

      const notifications = await Notification.find({
        type: "STOCK_LOW",
      });

      expect(notifications).toHaveLength(1);
      expect(notifications[0].recipient.toString()).toBe(adminUser._id.toString());
    });

    it("should allow an admin to update minimum units", async () => {
      const response = await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 10,
        })
        .expect(200);

      expect(response.body.success).toBe(true);

      expect(
        response.body.data.stock.minimumUnits
      ).toBe(10);
    });

    it("should recalculate status after threshold changes", async () => {
      await BloodStock.updateOne(
        {
          bloodGroup: "O+",
        },
        {
          $set: {
            units: 8,
          },
        }
      );

      const lowStockResponse = await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 10,
        })
        .expect(200);

      expect(
        lowStockResponse.body.data.stock.status
      ).toBe("low_stock");

      const availableResponse = await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 5,
        })
        .expect(200);

      expect(
        availableResponse.body.data.stock.status
      ).toBe("available");
    });

    it("should record the admin who updated the threshold", async () => {
      await request(app)
        .patch("/api/v1/stocks/A%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 8,
        })
        .expect(200);

      const stock = await BloodStock.findOne({
        bloodGroup: "A+",
      });

      expect(stock.lastUpdatedBy.toString()).toBe(
        adminUser._id.toString()
      );
    });

    it("should not change lastRestockedAt", async () => {
      const restockTime = new Date("2026-08-01T10:00:00Z");

      await BloodStock.updateOne(
        {
          bloodGroup: "B+",
        },
        {
          $set: {
            units: 10,
            lastRestockedAt: restockTime,
          },
        }
      );

      await request(app)
        .patch("/api/v1/stocks/B%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 8,
        })
        .expect(200);

      const stock = await BloodStock.findOne({
        bloodGroup: "B+",
      });

      expect(
        stock.lastRestockedAt.toISOString()
      ).toBe(restockTime.toISOString());
    });

    it("should reject a normal user", async () => {
      await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          minimumUnits: 10,
        })
        .expect(403);
    });

    it("should reject an unauthenticated request", async () => {
      await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .send({
          minimumUnits: 10,
        })
        .expect(401);
    });

    it("should reject negative minimum units", async () => {
      await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: -1,
        })
        .expect(400);
    });

    it("should reject fractional minimum units", async () => {
      await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 2.5,
        })
        .expect(400);
    });

    it("should reject unexpected fields", async () => {
      await request(app)
        .patch("/api/v1/stocks/O%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 5,
          units: 1000,
        })
        .expect(400);
    });

    it("should reject an invalid blood group", async () => {
      const response = await request(app)
        .patch("/api/v1/stocks/X%2B/minimum-units")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          minimumUnits: 10,
        })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        message: "Invalid blood group",
      });
    });
  }
);
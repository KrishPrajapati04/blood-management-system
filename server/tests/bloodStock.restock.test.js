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
import generateAccessToken from "../utils/generateToken.js";
import { seedBloodStockRecords } from "../utils/seedBloodStockRecords.js";

let mongoServer;
let adminToken;
let userToken;
let adminUser;

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-restock-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  adminUser = await User.create({
    name: "Stock Admin",
    email: "stockadmin@example.com",
    password: "Password123",
    phone: "+919876543210",
    role: "admin",
  });

  const normalUser = await User.create({
    name: "Normal User",
    email: "normal@example.com",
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
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("PATCH /api/v1/stocks/:bloodGroup/restock", () => {
  it("should allow an admin to restock blood", async () => {
    const response = await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.stock.bloodGroup).toBe("O+");

    expect(response.body.data.stock.units).toBe(10);

    expect(response.body.data.stock.status).toBe(
      "available"
    );
  });

  it("should add units instead of overwriting them", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(200);

    const response = await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 5,
      })
      .expect(200);

    expect(response.body.data.stock.units).toBe(15);
  });

  it("should record who restocked the inventory", async () => {
    await request(app)
      .patch("/api/v1/stocks/A%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 8,
      })
      .expect(200);

    const stock = await BloodStock.findOne({
      bloodGroup: "A+",
    });

    expect(stock.lastUpdatedBy.toString()).toBe(
      adminUser._id.toString()
    );

    expect(stock.lastRestockedAt).not.toBeNull();
  });

  it("should reject a normal user", async () => {
    const response = await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(403);

    expect(response.body.success).toBe(false);
  });

  it("should reject an unauthenticated request", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .send({
        unitsToAdd: 10,
      })
      .expect(401);
  });

  it("should reject zero or negative restock units", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 0,
      })
      .expect(400);

    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: -5,
      })
      .expect(400);
  });

  it("should reject fractional restock units", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 2.5,
      })
      .expect(400);
  });

  it("should reject an invalid blood group", async () => {
    const response = await request(app)
      .patch("/api/v1/stocks/X%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "Invalid blood group",
    });
  });

  it("should handle simultaneous restocks without losing units", async () => {
    const firstRequest = request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      });

    const secondRequest = request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 7,
      });

    const [firstResponse, secondResponse] =
      await Promise.all([
        firstRequest,
        secondRequest,
      ]);

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    const stock = await BloodStock.findOne({
      bloodGroup: "O+",
    });

    expect(stock.units).toBe(17);
  });
});
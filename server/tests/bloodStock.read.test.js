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
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import { seedBloodStockRecords } from "../utils/seedBloodStockRecords.js";
import generateAccessToken from "../utils/generateToken.js";

let mongoServer;
let adminToken;
let userToken;

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-blood-stock-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  const admin = await User.create({
  name: "Stock Admin",
  email: "stockadminread@example.com",
  password: "Password123",
  phone: "+919876543210",
  role: "admin",
});

const normalUser = await User.create({
  name: "Stock User",
  email: "stockuserread@example.com",
  password: "Password123",
  phone: "+919876543211",
  bloodGroup: "O+",
});

adminToken = generateAccessToken(admin._id);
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

describe("GET /api/v1/stocks", () => {
  it("should reject unauthenticated requests", async () => {
    const response = await request(app)
      .get("/api/v1/stocks")
      .expect(401);

    expect(response.body).toEqual({
      success: false,
      message: "Authentication required",
    });
  });
  it("should reject normal users", async () => {
  const response = await request(app)
    .get("/api/v1/stocks")
    .set("Authorization", `Bearer ${userToken}`)
    .expect(403);

  expect(response.body.success).toBe(false);
});

  it("should return all blood stock records", async () => {
    const response = await request(app)
      .get("/api/v1/stocks")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.count).toBe(8);

    expect(response.body.data.stocks).toHaveLength(8);
  });

  it("should return blood groups in canonical order", async () => {
    const response = await request(app)
      .get("/api/v1/stocks")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const returnedGroups =
      response.body.data.stocks.map(
        (stock) => stock.bloodGroup
      );

    expect(returnedGroups).toEqual(BLOOD_GROUPS);
  });

  it("should include calculated stock status", async () => {
    await BloodStock.updateOne(
      { bloodGroup: "O+" },
      {
        $set: {
          units: 10,
          minimumUnits: 5,
        },
      }
    );

    await BloodStock.updateOne(
      { bloodGroup: "B+" },
      {
        $set: {
          units: 3,
          minimumUnits: 5,
        },
      }
    );

    const response = await request(app)
      .get("/api/v1/stocks")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const oPositive =
      response.body.data.stocks.find(
        (stock) => stock.bloodGroup === "O+"
      );

    const bPositive =
      response.body.data.stocks.find(
        (stock) => stock.bloodGroup === "B+"
      );

    expect(oPositive.status).toBe("available");

    expect(bPositive.status).toBe("low_stock");
  });
});

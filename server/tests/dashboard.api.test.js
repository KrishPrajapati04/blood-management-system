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
import BloodRequest from "../models/BloodRequest.js";
import BloodStock from "../models/BloodStock.js";
import StockMovement from "../models/StockMovement.js";
import User from "../models/User.js";
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import generateAccessToken from "../utils/generateToken.js";

let mongoServer;
let admin;
let user;
let inactiveUser;
let adminToken;
let userToken;

const futureDate = () => {
  const date = new Date();
  date.setDate(date.getDate() + 5);
  return date;
};

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-dashboard-api-tests-123456789";
  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  [admin, user, inactiveUser] = await User.create([
    {
      name: "Dashboard Admin",
      email: "dashboardadmin@example.com",
      password: "Password123",
      phone: "+919876543210",
      role: "admin",
    },
    {
      name: "Dashboard User",
      email: "dashboarduser@example.com",
      password: "Password123",
      phone: "+919876543211",
      bloodGroup: "O+",
    },
    {
      name: "Inactive Dashboard User",
      email: "dashboardinactive@example.com",
      password: "Password123",
      phone: "+919876543212",
      bloodGroup: "A+",
      isActive: false,
    },
  ]);

  adminToken = generateAccessToken(admin._id);
  userToken = generateAccessToken(user._id);
});

afterEach(async () => {
  await Promise.all([
    BloodRequest.deleteMany({}),
    BloodStock.deleteMany({}),
    StockMovement.deleteMany({}),
    User.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

const createRequestRecords = async () => {
  return BloodRequest.create([
    {
      requester: user._id,
      patientName: "Pending Urgent Patient",
      bloodGroup: "O+",
      unitsRequested: 2,
      urgency: "URGENT",
      hospitalName: "Hospital One",
      neededBy: futureDate(),
      status: "PENDING",
      createdAt: new Date(Date.now() - 60_000),
    },
    {
      requester: user._id,
      patientName: "Pending Normal Patient",
      bloodGroup: "A+",
      unitsRequested: 1,
      urgency: "NORMAL",
      hospitalName: "Hospital Two",
      neededBy: futureDate(),
      status: "PENDING",
      createdAt: new Date(Date.now() - 50_000),
    },
    {
      requester: user._id,
      patientName: "Approved Patient",
      bloodGroup: "B+",
      unitsRequested: 3,
      urgency: "URGENT",
      hospitalName: "Hospital Three",
      neededBy: futureDate(),
      status: "APPROVED",
      createdAt: new Date(Date.now() - 40_000),
    },
    {
      requester: user._id,
      patientName: "Fulfilled Patient",
      bloodGroup: "AB+",
      unitsRequested: 1,
      urgency: "NORMAL",
      hospitalName: "Hospital Four",
      neededBy: futureDate(),
      status: "FULFILLED",
      createdAt: new Date(Date.now() - 30_000),
    },
    {
      requester: user._id,
      patientName: "Rejected Patient",
      bloodGroup: "AB-",
      unitsRequested: 2,
      urgency: "NORMAL",
      hospitalName: "Hospital Five",
      neededBy: futureDate(),
      status: "REJECTED",
      createdAt: new Date(Date.now() - 20_000),
    },
    {
      requester: user._id,
      patientName: "Cancelled Patient",
      bloodGroup: "O-",
      unitsRequested: 1,
      urgency: "NORMAL",
      hospitalName: "Hospital Six",
      neededBy: futureDate(),
      status: "CANCELLED",
      createdAt: new Date(Date.now() - 10_000),
    },
  ]);
};

const createStockRecords = async () => {
  return BloodStock.create([
    { bloodGroup: "A+", units: 10, minimumUnits: 5 },
    { bloodGroup: "A-", units: 0, minimumUnits: 5 },
    { bloodGroup: "B+", units: 3, minimumUnits: 5 },
    { bloodGroup: "B-", units: 5, minimumUnits: 5 },
    { bloodGroup: "AB+", units: 0, minimumUnits: 0 },
    { bloodGroup: "AB-", units: 6, minimumUnits: 5 },
    { bloodGroup: "O+", units: 2, minimumUnits: 2 },
    { bloodGroup: "O-", units: 12, minimumUnits: 5 },
  ]);
};

describe("GET /api/v1/dashboard/summary", () => {
  it("rejects unauthenticated requests", async () => {
    await request(app)
      .get("/api/v1/dashboard/summary")
      .expect(401);
  });

  it("rejects normal users", async () => {
    await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(403);
  });

  it("returns user and request summaries for admins", async () => {
    await createRequestRecords();

    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.users).toEqual({
      totalUsers: 2,
      activeUsers: 1,
    });
    expect(response.body.data.requests).toMatchObject({
      totalRequests: 6,
      pendingRequests: 2,
      approvedRequests: 1,
      fulfilledRequests: 1,
      rejectedRequests: 1,
      cancelledRequests: 1,
      urgentPendingRequests: 1,
    });
  });

  it("returns stock totals, statuses, and canonical ordering", async () => {
    await createStockRecords();

    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const { stock } = response.body.data;

    expect(stock.totalUnits).toBe(38);
    expect(stock.lowStockGroups).toBe(3);
    expect(stock.outOfStockGroups).toBe(2);
    expect(stock.bloodGroups).toHaveLength(8);
    expect(stock.bloodGroups.map((item) => item.bloodGroup)).toEqual(
      BLOOD_GROUPS
    );
    expect(
      stock.bloodGroups.find((item) => item.bloodGroup === "B+").status
    ).toBe("low_stock");
    expect(
      stock.bloodGroups.find((item) => item.bloodGroup === "A-").status
    ).toBe("out_of_stock");
  });

  it("returns five newest requests with safe requester fields", async () => {
    await createRequestRecords();

    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const recentRequests = response.body.data.recentRequests;

    expect(recentRequests).toHaveLength(5);
    expect(recentRequests[0].patientName).toBe("Cancelled Patient");
    expect(recentRequests[4].patientName).toBe("Pending Normal Patient");
    expect(recentRequests[0].requester).toMatchObject({
      name: user.name,
      email: user.email,
      bloodGroup: user.bloodGroup,
    });
    expect(recentRequests[0].requester.password).toBeUndefined();
    expect(recentRequests[0].requester.phone).toBeUndefined();
  });

  it("returns five newest stock movements with safe performer fields", async () => {
    const requests = await createRequestRecords();

    await StockMovement.create(
      [1, 2, 3, 4, 5, 6].map((number) => ({
        bloodGroup: "O+",
        type: "RESTOCK",
        direction: "IN",
        units: number,
        balanceAfter: number + 10,
        performedBy: admin._id,
        relatedRequest: requests[0]._id,
        createdAt: new Date(Date.now() - (6 - number) * 10_000),
      }))
    );

    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const recentMovements = response.body.data.recentStockMovements;

    expect(recentMovements).toHaveLength(5);
    expect(recentMovements[0].units).toBe(6);
    expect(recentMovements[4].units).toBe(2);
    expect(recentMovements[0].performedBy).toMatchObject({
      name: admin.name,
      email: admin.email,
      role: "admin",
    });
    expect(recentMovements[0].performedBy.password).toBeUndefined();
    expect(recentMovements[0].performedBy.phone).toBeUndefined();
    expect(recentMovements[0].relatedRequest).toBe(
      requests[0]._id.toString()
    );
  });

  it("returns zero counts and empty arrays when operational collections are empty", async () => {
    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.data.requests).toMatchObject({
      totalRequests: 0,
      pendingRequests: 0,
      approvedRequests: 0,
      fulfilledRequests: 0,
      rejectedRequests: 0,
      cancelledRequests: 0,
      urgentPendingRequests: 0,
    });
    expect(response.body.data.stock).toEqual({
      totalUnits: 0,
      lowStockGroups: 0,
      outOfStockGroups: 0,
      bloodGroups: [],
    });
    expect(response.body.data.recentRequests).toEqual([]);
    expect(response.body.data.recentStockMovements).toEqual([]);
  });
});

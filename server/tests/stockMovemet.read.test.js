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
import StockMovement from "../models/StockMovement.js";
import generateAccessToken from "../utils/generateToken.js";

let mongoServer;
let admin;
let adminToken;
let userToken;

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-movement-read-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  admin = await User.create({
    name: "Movement Admin",
    email: "movementadmin@example.com",
    password: "Password123",
    phone: "+919876543210",
    role: "admin",
  });

  const normalUser = await User.create({
    name: "Movement User",
    email: "movementuser@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "A+",
  });

  adminToken = generateAccessToken(admin._id);

  userToken = generateAccessToken(
    normalUser._id
  );

  await StockMovement.create([
    {
      bloodGroup: "O+",
      type: "RESTOCK",
      direction: "IN",
      units: 10,
      balanceAfter: 10,
      performedBy: admin._id,
    },
    {
      bloodGroup: "A+",
      type: "RESTOCK",
      direction: "IN",
      units: 5,
      balanceAfter: 5,
      performedBy: admin._id,
    },
    {
      bloodGroup: "O+",
      type: "ADJUSTMENT",
      direction: "OUT",
      units: 2,
      balanceAfter: 8,
      performedBy: admin._id,
      note: "Test adjustment",
    },
  ]);
});

afterEach(async () => {
  await StockMovement.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("GET /api/v1/stocks/movements", () => {
  it("should reject unauthenticated users", async () => {
    await request(app)
      .get("/api/v1/stocks/movements")
      .expect(401);
  });

  it("should reject normal users", async () => {
    await request(app)
      .get("/api/v1/stocks/movements")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(403);
  });

  it("should allow an admin to view movement history", async () => {
    const response = await request(app)
      .get("/api/v1/stocks/movements")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(
      response.body.data.movements
    ).toHaveLength(3);

    expect(
      response.body.data.pagination.total
    ).toBe(3);
  });

  it("should populate the user who performed the movement", async () => {
    const response = await request(app)
      .get("/api/v1/stocks/movements")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    const movement =
      response.body.data.movements[0];

    expect(movement.performedBy).toBeDefined();

    expect(
      movement.performedBy.email
    ).toBe("movementadmin@example.com");

    expect(
      movement.performedBy.password
    ).toBeUndefined();
  });

  it("should filter movements by blood group", async () => {
    const response = await request(app)
      .get(
        "/api/v1/stocks/movements?bloodGroup=O%2B"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.movements
    ).toHaveLength(2);

    for (const movement of response.body.data
      .movements) {
      expect(movement.bloodGroup).toBe("O+");
    }
  });

  it("should filter movements by type", async () => {
    const response = await request(app)
      .get(
        "/api/v1/stocks/movements?type=RESTOCK"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.movements
    ).toHaveLength(2);

    for (const movement of response.body.data
      .movements) {
      expect(movement.type).toBe("RESTOCK");
    }
  });

  it("should filter movements by direction", async () => {
    const response = await request(app)
      .get(
        "/api/v1/stocks/movements?direction=OUT"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.movements
    ).toHaveLength(1);

    expect(
      response.body.data.movements[0].direction
    ).toBe("OUT");
  });

  it("should paginate movement history", async () => {
    const response = await request(app)
      .get(
        "/api/v1/stocks/movements?page=1&limit=2"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.movements
    ).toHaveLength(2);

    expect(
      response.body.data.pagination
    ).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true,
    });
  });

  it("should reject an invalid blood group filter", async () => {
    await request(app)
      .get(
        "/api/v1/stocks/movements?bloodGroup=X%2B"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });

  it("should reject an invalid page", async () => {
    await request(app)
      .get(
        "/api/v1/stocks/movements?page=0"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });

  it("should reject an excessive limit", async () => {
    await request(app)
      .get(
        "/api/v1/stocks/movements?limit=101"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });

  it("should reject unexpected query parameters", async () => {
    await request(app)
      .get(
        "/api/v1/stocks/movements?random=value"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });
});
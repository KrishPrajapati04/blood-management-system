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

import generateAccessToken from "../utils/generateToken.js";

let mongoServer;

let admin;
let userOne;
let userTwo;

let adminToken;
let userToken;

const futureDate = () => {
  const date = new Date();

  date.setDate(date.getDate() + 5);

  return date;
};

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-admin-request-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
},600000);

beforeEach(async () => {
  admin = await User.create({
    name: "Request Admin",
    email: "queueadmin@example.com",
    password: "Password123",
    phone: "+919876543210",
    role: "admin",
  });

  userOne = await User.create({
    name: "User One",
    email: "queueuserone@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "O+",
  });

  userTwo = await User.create({
    name: "User Two",
    email: "queueusertwo@example.com",
    password: "Password123",
    phone: "+919876543212",
    bloodGroup: "A+",
  });

  adminToken = generateAccessToken(admin._id);

  userToken = generateAccessToken(userOne._id);

  await BloodRequest.create([
    {
      requester: userOne._id,
      patientName: "Patient One",
      bloodGroup: "O+",
      unitsRequested: 2,
      urgency: "URGENT",
      hospitalName: "Hospital One",
      neededBy: futureDate(),
      status: "PENDING",
    },

    {
      requester: userTwo._id,
      patientName: "Patient Two",
      bloodGroup: "A+",
      unitsRequested: 1,
      urgency: "NORMAL",
      hospitalName: "Hospital Two",
      neededBy: futureDate(),
      status: "APPROVED",
      reviewedBy: admin._id,
      reviewedAt: new Date(),
    },

    {
      requester: userOne._id,
      patientName: "Patient Three",
      bloodGroup: "O+",
      unitsRequested: 3,
      urgency: "NORMAL",
      hospitalName: "Hospital Three",
      neededBy: futureDate(),
      status: "REJECTED",
      reviewedBy: admin._id,
      reviewedAt: new Date(),
      adminNote: "Test rejection",
    },

    {
      requester: userTwo._id,
      patientName: "Patient Four",
      bloodGroup: "B+",
      unitsRequested: 4,
      urgency: "URGENT",
      hospitalName: "Hospital Four",
      neededBy: futureDate(),
      status: "PENDING",
    },
  ]);
});

afterEach(async () => {
  await BloodRequest.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("GET /api/v1/requests", () => {
  it("should reject unauthenticated requests", async () => {
    await request(app)
      .get("/api/v1/requests")
      .expect(401);
  });

  it("should reject normal users", async () => {
    await request(app)
      .get("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(403);
  });

  it("should allow admin to view all requests", async () => {
    const response = await request(app)
      .get("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(
      response.body.data.requests
    ).toHaveLength(4);

    expect(
      response.body.data.pagination.total
    ).toBe(4);
  });

  it("should populate requester information", async () => {
    const response = await request(app)
      .get("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    const bloodRequest =
      response.body.data.requests[0];

    expect(
      bloodRequest.requester
    ).toBeDefined();

    expect(
      bloodRequest.requester.name
    ).toBeDefined();

    expect(
      bloodRequest.requester.email
    ).toBeDefined();

    expect(
      bloodRequest.requester.password
    ).toBeUndefined();
  });

  it("should filter by status", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests?status=PENDING"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.requests
    ).toHaveLength(2);

    for (const bloodRequest of response.body.data
      .requests) {
      expect(bloodRequest.status).toBe(
        "PENDING"
      );
    }
  });

  it("should filter by blood group", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests?bloodGroup=O%2B"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.requests
    ).toHaveLength(2);

    for (const bloodRequest of response.body.data
      .requests) {
      expect(bloodRequest.bloodGroup).toBe(
        "O+"
      );
    }
  });

  it("should filter by urgency", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests?urgency=URGENT"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.requests
    ).toHaveLength(2);

    for (const bloodRequest of response.body.data
      .requests) {
      expect(bloodRequest.urgency).toBe(
        "URGENT"
      );
    }
  });

  it("should combine filters", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests?status=PENDING&bloodGroup=O%2B&urgency=URGENT"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.requests
    ).toHaveLength(1);

    expect(
      response.body.data.requests[0]
        .patientName
    ).toBe("Patient One");
  });

  it("should paginate admin request results", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests?page=1&limit=2"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    expect(
      response.body.data.requests
    ).toHaveLength(2);

    expect(
      response.body.data.pagination
    ).toEqual({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true,
    });
  });

  it("should populate reviewer information when present", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests?status=APPROVED"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(200);

    const bloodRequest =
      response.body.data.requests[0];

    expect(
      bloodRequest.reviewedBy.email
    ).toBe("queueadmin@example.com");

    expect(
      bloodRequest.reviewedBy.password
    ).toBeUndefined();
  });

  it("should reject invalid status filter", async () => {
    await request(app)
      .get(
        "/api/v1/requests?status=HELLO"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });

  it("should reject invalid blood group filter", async () => {
    await request(app)
      .get(
        "/api/v1/requests?bloodGroup=X%2B"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });

  it("should reject invalid urgency filter", async () => {
    await request(app)
      .get(
        "/api/v1/requests?urgency=EXTREME"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });

  it("should reject invalid pagination", async () => {
    await request(app)
      .get("/api/v1/requests?page=0")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);

    await request(app)
      .get("/api/v1/requests?limit=101")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });

  it("should reject unexpected query parameters", async () => {
    await request(app)
      .get(
        "/api/v1/requests?random=value"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(400);
  });
});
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

let user;
let otherUser;

let userToken;
let otherUserToken;
let adminToken;

const futureDate = () => {
  const date = new Date();

  date.setDate(date.getDate() + 5);

  return date;
};

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-my-request-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  user = await User.create({
    name: "Request History User",
    email: "historyuser@example.com",
    password: "Password123",
    phone: "+919876543210",
    bloodGroup: "O+",
  });

  otherUser = await User.create({
    name: "Other User",
    email: "otherhistory@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "A+",
  });

  const admin = await User.create({
    name: "History Admin",
    email: "historyadmin@example.com",
    password: "Password123",
    phone: "+919876543212",
    role: "admin",
  });

  userToken = generateAccessToken(user._id);

  otherUserToken = generateAccessToken(
    otherUser._id
  );

  adminToken = generateAccessToken(admin._id);

  await BloodRequest.create([
    {
      requester: user._id,
      patientName: "Patient One",
      bloodGroup: "O+",
      unitsRequested: 2,
      urgency: "NORMAL",
      hospitalName: "Hospital One",
      neededBy: futureDate(),
      status: "PENDING",
    },

    {
      requester: user._id,
      patientName: "Patient Two",
      bloodGroup: "A+",
      unitsRequested: 1,
      urgency: "URGENT",
      hospitalName: "Hospital Two",
      neededBy: futureDate(),
      status: "APPROVED",
    },

    {
      requester: user._id,
      patientName: "Patient Three",
      bloodGroup: "B+",
      unitsRequested: 3,
      urgency: "NORMAL",
      hospitalName: "Hospital Three",
      neededBy: futureDate(),
      status: "PENDING",
    },

    {
      requester: otherUser._id,
      patientName: "Other Patient",
      bloodGroup: "AB+",
      unitsRequested: 2,
      urgency: "NORMAL",
      hospitalName: "Other Hospital",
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

describe("GET /api/v1/requests/my", () => {
  it("should reject unauthenticated users", async () => {
    await request(app)
      .get("/api/v1/requests/my")
      .expect(401);
  });

  it("should reject admins", async () => {
    await request(app)
      .get("/api/v1/requests/my")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .expect(403);
  });

  it("should return only the authenticated user's requests", async () => {
    const response = await request(app)
      .get("/api/v1/requests/my")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(
      response.body.data.requests
    ).toHaveLength(3);

    expect(
      response.body.data.pagination.total
    ).toBe(3);

    for (const bloodRequest of response.body.data
      .requests) {
      expect(bloodRequest.requester).toBe(
        user._id.toString()
      );
    }
  });

  it("should not expose another user's requests", async () => {
    const response = await request(app)
      .get("/api/v1/requests/my")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(200);

    const requesterIds =
      response.body.data.requests.map(
        (bloodRequest) =>
          bloodRequest.requester
      );

    expect(requesterIds).not.toContain(
      otherUser._id.toString()
    );
  });

  it("returns a rejected request's visible reason without private admin notes", async () => {
    const rejected = await BloodRequest.create({
      requester: user._id,
      patientName: "Rejected Patient",
      bloodGroup: "O+",
      unitsRequested: 2,
      urgency: "NORMAL",
      hospitalName: "Rejected Hospital",
      neededBy: futureDate(),
      status: "REJECTED",
      adminNote: "The requested blood type is not available.",
    });

    await BloodRequest.create({
      requester: user._id,
      patientName: "Private Note Patient",
      bloodGroup: "A+",
      unitsRequested: 1,
      urgency: "NORMAL",
      hospitalName: "Private Hospital",
      neededBy: futureDate(),
      status: "APPROVED",
      adminNote: "Private administrative note.",
    });

    const response = await request(app)
      .get("/api/v1/requests/my")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    const rejectedResponse = response.body.data.requests.find(
      item => item._id === rejected._id.toString()
    );
    const approvedResponse = response.body.data.requests.find(
      item => item.patientName === "Private Note Patient"
    );

    expect(rejectedResponse.rejectionReason).toBe(
      "The requested blood type is not available."
    );
    expect(rejectedResponse.adminNote).toBeUndefined();
    expect(approvedResponse.adminNote).toBeUndefined();
    expect(approvedResponse.rejectionReason).toBeUndefined();
  });

  it("should allow another user to see only their own requests", async () => {
    const response = await request(app)
      .get("/api/v1/requests/my")
      .set(
        "Authorization",
        `Bearer ${otherUserToken}`
      )
      .expect(200);

    expect(
      response.body.data.requests
    ).toHaveLength(1);

    expect(
      response.body.data.requests[0].requester
    ).toBe(otherUser._id.toString());
  });

  it("should filter requests by status", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests/my?status=PENDING"
      )
      .set(
        "Authorization",
        `Bearer ${userToken}`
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

    expect(
      response.body.data.pagination.total
    ).toBe(2);
  });

  it("should paginate the user's requests", async () => {
    const response = await request(app)
      .get(
        "/api/v1/requests/my?page=1&limit=2"
      )
      .set(
        "Authorization",
        `Bearer ${userToken}`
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
      total: 3,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true,
    });
  });

  it("should reject an invalid status", async () => {
    await request(app)
      .get(
        "/api/v1/requests/my?status=HELLO"
      )
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(400);
  });

  it("should reject page zero", async () => {
    await request(app)
      .get("/api/v1/requests/my?page=0")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(400);
  });

  it("should reject excessive page limits", async () => {
    await request(app)
      .get("/api/v1/requests/my?limit=51")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(400);
  });

  it("should reject unexpected query parameters", async () => {
    await request(app)
      .get(
        `/api/v1/requests/my?requester=${otherUser._id}`
      )
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .expect(400);
  });
});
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
import Notification from "../models/Notification.js";

import generateAccessToken from "../utils/generateToken.js";

let mongoServer;
let normalUser;
let admin;
let userToken;
let adminToken;

const getFutureDate = () => {
  const date = new Date();

  date.setDate(date.getDate() + 3);

  return date.toISOString();
};

const getPastDate = () => {
  const date = new Date();

  date.setDate(date.getDate() - 2);

  return date.toISOString();
};

const validBody = () => ({
  patientName: "Test Patient",
  bloodGroup: "O+",
  unitsRequested: 2,
  urgency: "URGENT",
  hospitalName: "Test Hospital",
  neededBy: getFutureDate(),
});

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-request-create-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  normalUser = await User.create({
    name: "Request User",
    email: "requestuser@example.com",
    password: "Password123",
    phone: "+919876543210",
    bloodGroup: "O+",
  });

  admin = await User.create({
    name: "Request Admin",
    email: "requestadmin@example.com",
    password: "Password123",
    phone: "+919876543211",
    role: "admin",
  });

  userToken = generateAccessToken(
    normalUser._id
  );

  adminToken = generateAccessToken(
    admin._id
  );

  await BloodStock.create({
    bloodGroup: "O+",
    units: 20,
    minimumUnits: 5,
  });
});

afterEach(async () => {
  await BloodRequest.deleteMany({});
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

describe("POST /api/v1/requests", () => {
  it("notifies active administrators about submitted requests", async () => {
    await User.create({
      name: "Inactive Request Admin",
      email: "inactive-request-admin@example.com",
      password: "Password123",
      phone: "+919876543213",
      role: "admin",
      isActive: false,
    });

    await User.create({
      name: "Second Request Admin",
      email: "second-request-admin@example.com",
      password: "Password123",
      phone: "+919876543214",
      role: "admin",
    });

    const response = await request(app)
      .post("/api/v1/requests")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ ...validBody(), urgency: "NORMAL" })
      .expect(201);

    const notifications = await Notification.find({
      type: "REQUEST_SUBMITTED",
    });

    expect(notifications).toHaveLength(2);
    expect(notifications.map(item => item.recipient.toString()).sort()).toEqual(
      [admin._id.toString(), (await User.findOne({ email: "second-request-admin@example.com" }))._id.toString()].sort()
    );
    expect(notifications.every(item => item.relatedRequest.toString() === response.body.data.request._id)).toBe(true);
    expect(await Notification.countDocuments({ recipient: normalUser._id })).toBe(0);
  });

  it("uses a distinct urgent request notification", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set("Authorization", `Bearer ${userToken}`)
      .send(validBody())
      .expect(201);

    const notifications = await Notification.find({
      type: "URGENT_REQUEST_SUBMITTED",
    });

    expect(notifications).toHaveLength(1);
    expect(notifications[0].recipient.toString()).toBe(admin._id.toString());
  });

  it("should allow a normal user to create a blood request", async () => {
    const response = await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send(validBody())
      .expect(201);

    expect(response.body.success).toBe(true);

    expect(
      response.body.data.request.status
    ).toBe("PENDING");

    expect(
      response.body.data.request.bloodGroup
    ).toBe("O+");

    expect(
      response.body.data.request.unitsRequested
    ).toBe(2);
  });

  it("should automatically use the authenticated user as requester", async () => {
    const response = await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send(validBody())
      .expect(201);

    expect(
      response.body.data.request.requester
    ).toBe(normalUser._id.toString());
  });

  it("should not decrease stock when a request is created", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send(validBody())
      .expect(201);

    const stock = await BloodStock.findOne({
      bloodGroup: "O+",
    });

    expect(stock.units).toBe(20);
  });

  it("should reject unauthenticated requests", async () => {
    await request(app)
      .post("/api/v1/requests")
      .send(validBody())
      .expect(401);
  });

  it("should reject an admin from creating a normal user request", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send(validBody())
      .expect(403);
  });

  it("should reject an invalid blood group", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({
        ...validBody(),
        bloodGroup: "X+",
      })
      .expect(400);
  });

  it("should reject zero requested units", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({
        ...validBody(),
        unitsRequested: 0,
      })
      .expect(400);
  });

  it("should reject fractional requested units", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({
        ...validBody(),
        unitsRequested: 1.5,
      })
      .expect(400);
  });

  it("should reject a past needed-by date", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({
        ...validBody(),
        neededBy: getPastDate(),
      })
      .expect(400);
  });

  it("should reject user-controlled status", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({
        ...validBody(),
        status: "FULFILLED",
      })
      .expect(400);
  });

  it("should reject user-controlled requester", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({
        ...validBody(),
        requester:
          new mongoose.Types.ObjectId().toString(),
      })
      .expect(400);
  });

  it("should reject user-controlled review fields", async () => {
    await request(app)
      .post("/api/v1/requests")
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({
        ...validBody(),
        reviewedBy:
          new mongoose.Types.ObjectId().toString(),
      })
      .expect(400);
  });
});
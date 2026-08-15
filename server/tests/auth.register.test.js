import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import app from "../app.js";
import User from "../models/User.js";

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  const mongoUri = mongoServer.getUri();

  await mongoose.connect(mongoUri);
});

afterEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("POST /api/v1/auth/register", () => {
  const validUser = {
    name: "Test User",
    email: "testuser@example.com",
    password: "Password123",
    phone: "+919876543210",
    bloodGroup: "O+",
  };

  it("should register a new user", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send(validUser)
      .expect(201);

    expect(response.body.success).toBe(true);

    expect(response.body.message).toBe(
      "User registered successfully"
    );

    expect(response.body.data.user.email).toBe(
      "testuser@example.com"
    );

    expect(response.body.data.user.role).toBe("user");

    expect(response.body.data.user.password).toBeUndefined();
  });

  it("should store the password as a hash", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send(validUser)
      .expect(201);

    const storedUser = await User.findOne({
      email: validUser.email,
    }).select("+password");

    expect(storedUser).not.toBeNull();

    expect(storedUser.password).not.toBe(
      validUser.password
    );

    expect(
      await storedUser.comparePassword(validUser.password)
    ).toBe(true);
  });

  it("should reject duplicate email registration", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send(validUser)
      .expect(201);

    const response = await request(app)
      .post("/api/v1/auth/register")
      .send(validUser)
      .expect(409);

    expect(response.body).toEqual({
      success: false,
      message: "An account with this email already exists",
    });
  });

  it("should reject an invalid email", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        ...validUser,
        email: "invalid-email",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "Validation failed"
    );
  });

  it("should reject a short password", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        ...validUser,
        password: "123",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should reject an invalid blood group", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        ...validUser,
        bloodGroup: "X+",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should prevent public users from assigning admin role", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        ...validUser,
        role: "admin",
      })
      .expect(400);

    expect(response.body.success).toBe(false);

    const admin = await User.findOne({
      email: validUser.email,
    });

    expect(admin).toBeNull();
  });
});
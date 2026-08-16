import jwt from "jsonwebtoken";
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

let mongoServer;

const loginCredentials = {
  email: "loginuser@example.com",
  password: "Password123",
};

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-that-is-long-enough-for-automated-testing-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  await User.create({
    name: "Login User",
    email: loginCredentials.email,
    password: loginCredentials.password,
    phone: "+919876543210",
    bloodGroup: "O+",
  });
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

describe("POST /api/v1/auth/login", () => {
  it("should login with valid credentials", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send(loginCredentials)
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.message).toBe(
      "Login successful"
    );

    expect(response.body.data.accessToken).toEqual(
      expect.any(String)
    );

    expect(response.body.data.user.email).toBe(
      loginCredentials.email
    );

    expect(response.body.data.user.password).toBeUndefined();
  });

  it("should return a valid signed JWT", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send(loginCredentials)
      .expect(200);

    const token = response.body.data.accessToken;

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        issuer: "blood-management-api",
        audience: "blood-management-client",
      }
    );

    expect(decoded.sub).toBeDefined();
  });

  it("should update lastLoginAt after successful login", async () => {
    await request(app)
      .post("/api/v1/auth/login")
      .send(loginCredentials)
      .expect(200);

    const user = await User.findOne({
      email: loginCredentials.email,
    });

    expect(user.lastLoginAt).not.toBeNull();
  });

  it("should reject an incorrect password", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: loginCredentials.email,
        password: "WrongPassword123",
      })
      .expect(401);

    expect(response.body).toEqual({
      success: false,
      message: "Invalid email or password",
    });
  });

  it("should reject an unknown email", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "unknown@example.com",
        password: "Password123",
      })
      .expect(401);

    expect(response.body).toEqual({
      success: false,
      message: "Invalid email or password",
    });
  });

  it("should reject invalid login input", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "invalid-email",
        password: "",
      })
      .expect(400);

    expect(response.body.success).toBe(false);

    expect(response.body.message).toBe(
      "Validation failed"
    );
  });

  it("should reject a disabled account", async () => {
    await User.updateOne(
      { email: loginCredentials.email },
      {
        $set: {
          isActive: false,
        },
      }
    );

    const response = await request(app)
      .post("/api/v1/auth/login")
      .send(loginCredentials)
      .expect(403);

    expect(response.body).toEqual({
      success: false,
      message: "This account has been disabled",
    });
  });
});
describe("GET /api/v1/auth/me", () => {
  it("should return the authenticated user", async () => {
    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send(loginCredentials)
      .expect(200);

    const token = loginResponse.body.data.accessToken;

    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.user.email).toBe(
      loginCredentials.email
    );

    expect(response.body.data.user.password).toBeUndefined();
  });

  it("should reject a request without a token", async () => {
    const response = await request(app)
      .get("/api/v1/auth/me")
      .expect(401);

    expect(response.body).toEqual({
      success: false,
      message: "Authentication required",
    });
  });

  it("should reject an invalid token", async () => {
    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer invalid-token")
      .expect(401);

    expect(response.body).toEqual({
      success: false,
      message: "Invalid authentication token",
    });
  });

  it("should reject a token when the user account is disabled", async () => {
    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send(loginCredentials)
      .expect(200);

    const token = loginResponse.body.data.accessToken;

    await User.updateOne(
      { email: loginCredentials.email },
      {
        $set: {
          isActive: false,
        },
      }
    );

    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);

    expect(response.body).toEqual({
      success: false,
      message: "This account has been disabled",
    });
  });
});
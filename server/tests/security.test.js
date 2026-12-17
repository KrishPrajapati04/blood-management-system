import express from "express";
import request from "supertest";
import mongoose from "mongoose";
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
import generateAccessToken from "../utils/generateToken.js";
import { errorHandler } from "../middleware/errorMiddleware.js";
import { validateEnvironment } from "../config/env.js";

let mongoServer;

beforeAll(async () => {
  process.env.JWT_SECRET = "test-security-secret-for-automated-tests-123456789";
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();
  await mongoServer?.stop();
});

describe("API security controls", () => {
  it("keeps health and authorization behavior, and sets security headers", async () => {
    const health = await request(app).get("/api/health").expect(200);
    expect(health.body.success).toBe(true);
    expect(health.headers["x-content-type-options"]).toBe("nosniff");
    expect(health.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(health.headers["x-powered-by"]).toBeUndefined();

    await request(app).get("/api/v1/users").expect(401);
    const user = await User.create({
      name: "Normal User",
      email: "normal@example.com",
      password: "Password123",
      phone: "+919876543210",
      bloodGroup: "O+",
    });
    await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${generateAccessToken(user._id)}`)
      .expect(403);
  });

  it("honors the configured frontend origin and rejects oversized JSON", async () => {
    const response = await request(app)
      .get("/api/health")
      .set("Origin", process.env.CLIENT_URL || "http://localhost:5173")
      .expect(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      process.env.CLIENT_URL || "http://localhost:5173"
    );
    expect(response.headers["access-control-allow-credentials"]).toBe("true");

    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "test@example.com", password: "a".repeat(110_000) })
      .expect(413);
  });

  it("preserves public errors while hiding internal production errors", async () => {
    const testApp = express();
    testApp.get("/internal", () => {
      throw new Error("database connection details");
    });
    testApp.get("/conflict", () => {
      const error = new Error("Account conflict");
      error.statusCode = 409;
      throw error;
    });
    testApp.use(errorHandler);
    const oldNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const internal = await request(testApp).get("/internal").expect(500);
      expect(internal.body).toEqual({
        success: false,
        message: "Internal server error",
      });
      expect(JSON.stringify(internal.body)).not.toContain("stack");
      const conflict = await request(testApp).get("/conflict").expect(409);
      expect(conflict.body.message).toBe("Account conflict");
    } finally {
      process.env.NODE_ENV = oldNodeEnv;
    }
  });

  it("allows ordinary login attempts then rate limits repeated attempts", async () => {
    const user = await User.create({
      name: "Login User",
      email: "loginsecurity@example.com",
      password: "Password123",
      phone: "+919876543211",
      bloodGroup: "O+",
    });
    const valid = await request(app).post("/api/v1/auth/login").send({
      email: user.email,
      password: "Password123",
    }).expect(200);
    expect(valid.body.data.accessToken).toBeDefined();

    let limited;
    for (let attempt = 0; attempt < 22; attempt += 1) {
      const result = await request(app).post("/api/v1/auth/login").send({
        email: "missing@example.com",
        password: "WrongPassword123",
      });
      if (result.status === 429) {
        limited = result;
        break;
      }
      expect(result.status).toBe(401);
    }
    expect(limited?.body).toEqual({
      success: false,
      message: "Too many authentication attempts. Please try again later.",
    });
  }, 30000);
});

describe("startup environment validation", () => {
  it("requires secrets and validates origin and port without printing values", () => {
    expect(() => validateEnvironment({ JWT_SECRET: "secret" })).toThrow("MONGO_URI");
    expect(() => validateEnvironment({ MONGO_URI: "mongodb://localhost" })).toThrow("JWT_SECRET");
    expect(() => validateEnvironment({
      MONGO_URI: "mongodb://localhost",
      JWT_SECRET: "secret",
      NODE_ENV: "production",
    })).toThrow("CLIENT_URL");
    expect(() => validateEnvironment({
      MONGO_URI: "mongodb://localhost",
      JWT_SECRET: "secret",
      PORT: "invalid",
    })).toThrow("PORT");
  });
});

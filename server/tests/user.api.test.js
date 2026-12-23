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
import generateAccessToken from "../utils/generateToken.js";

let mongoServer;
let admin;
let user;
let inactiveUser;
let adminToken;
let userToken;

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-user-api-tests-123456789";
  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  [admin, user, inactiveUser] = await User.create([
    {
      name: "User Management Admin",
      email: "usermanagementadmin@example.com",
      password: "Password123",
      phone: "+919876543210",
      role: "admin",
    },
    {
      name: "Profile User",
      email: "profileuser@example.com",
      password: "Password123",
      phone: "+919876543211",
      bloodGroup: "O+",
    },
    {
      name: "Inactive User",
      email: "inactiveuser@example.com",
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
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("PATCH /api/v1/users/me", () => {
  it("rejects unauthenticated requests", async () => {
    await request(app)
      .patch("/api/v1/users/me")
      .send({ name: "Updated Name" })
      .expect(401);
  });

  it("allows partial profile updates and returns a safe user", async () => {
    const response = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Updated Profile User" })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.user.name).toBe(
      "Updated Profile User"
    );
    expect(response.body.data.user.phone).toBe(user.phone);
    expect(response.body.data.user.bloodGroup).toBe(
      user.bloodGroup
    );
    expect(response.body.data.user.password).toBeUndefined();
    expect(response.body.data.user.__v).toBeUndefined();
  });

  it("updates name and phone", async () => {
    const response = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        name: "Updated Profile Name",
        phone: "+919999999999",
      })
      .expect(200);

    expect(response.body.data.user.phone).toBe(
      "+919999999999"
    );
    expect(response.body.data.user.name).toBe(
      "Updated Profile Name"
    );
    expect(response.body.data.user.bloodGroup).toBe("O+");
  });

  it("rejects invalid values and empty updates", async () => {
    await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ phone: "invalid" })
      .expect(400);

    await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${userToken}`)
      .send({})
      .expect(400);
  });

  it("rejects protected and unknown profile fields", async () => {
    for (const field of [
      "role",
      "isActive",
      "password",
      "email",
      "bloodGroup",
      "lastLoginAt",
      "unknownField",
    ]) {
      await request(app)
        .patch("/api/v1/users/me")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ [field]: "not-allowed" })
        .expect(400);
    }

    const unchanged = await User.findById(user._id);
    expect(unchanged.role).toBe("user");
    expect(unchanged.isActive).toBe(true);
    expect(unchanged.email).toBe(user.email);
    expect(unchanged.bloodGroup).toBe(user.bloodGroup);

    await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Must Not Apply", bloodGroup: "AB+" })
      .expect(400);

    const afterMixedPayload = await User.findById(user._id);
    expect(afterMixedPayload.name).toBe(user.name);
    expect(afterMixedPayload.bloodGroup).toBe(user.bloodGroup);
  });
});

describe("GET /api/v1/users", () => {
  it("requires authentication and admin authorization", async () => {
    await request(app)
      .get("/api/v1/users")
      .expect(401);

    await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(403);
  });

  it("lists safe users with pagination and newest-first ordering", async () => {
    const newestUser = await User.create({
      name: "Newest User",
      email: "newestuser@example.com",
      password: "Password123",
      phone: "+919876543299",
      bloodGroup: "B+",
    });

    const response = await request(app)
      .get("/api/v1/users?page=1&limit=2")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.users).toHaveLength(2);
    expect(response.body.data.users[0].id).toBe(
      newestUser._id.toString()
    );
    expect(response.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true,
    });

    for (const listedUser of response.body.data.users) {
      expect(listedUser.password).toBeUndefined();
      expect(listedUser.__v).toBeUndefined();
    }
  });

  it("filters by role and active state", async () => {
    const admins = await request(app)
      .get("/api/v1/users?role=admin")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const inactive = await request(app)
      .get("/api/v1/users?isActive=false")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(admins.body.data.users).toHaveLength(1);
    expect(admins.body.data.users[0].role).toBe("admin");
    expect(inactive.body.data.users).toHaveLength(1);
    expect(inactive.body.data.users[0].id).toBe(
      inactiveUser._id.toString()
    );
  });

  it("searches safely by name and email", async () => {
    const nameResponse = await request(app)
      .get("/api/v1/users?search=Profile%20User")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const emailResponse = await request(app)
      .get("/api/v1/users?search=inactiveuser%40example.com")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const escapedSearchResponse = await request(app)
      .get("/api/v1/users?search=%5B")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(nameResponse.body.data.users).toHaveLength(1);
    expect(nameResponse.body.data.users[0].name).toBe(
      "Profile User"
    );
    expect(emailResponse.body.data.users).toHaveLength(1);
    expect(emailResponse.body.data.users[0].email).toBe(
      inactiveUser.email
    );
    expect(escapedSearchResponse.body.data.users).toEqual([]);
  });

  it("rejects invalid and unknown query parameters", async () => {
    await request(app)
      .get("/api/v1/users?role=owner")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(400);

    await request(app)
      .get("/api/v1/users?isActive=yes")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(400);

    await request(app)
      .get("/api/v1/users?random=value")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(400);
  });
});

describe("PATCH /api/v1/users/:userId/status", () => {
  it("requires authentication and admin authorization", async () => {
    await request(app)
      .patch(`/api/v1/users/${user._id}/status`)
      .send({ isActive: false })
      .expect(401);

    await request(app)
      .patch(`/api/v1/users/${inactiveUser._id}/status`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ isActive: true })
      .expect(403);
  });

  it("allows an admin to deactivate and reactivate another user", async () => {
    const deactivated = await request(app)
      .patch(`/api/v1/users/${user._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    expect(deactivated.body.data.user.isActive).toBe(false);

    const reactivated = await request(app)
      .patch(`/api/v1/users/${user._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: true })
      .expect(200);

    expect(reactivated.body.data.user.isActive).toBe(true);
  });

  it("rejects invalid IDs, missing users, and invalid bodies", async () => {
    await request(app)
      .patch("/api/v1/users/not-an-object-id/status")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(400);

    await request(app)
      .patch(
        `/api/v1/users/${new mongoose.Types.ObjectId()}/status`
      )
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(404);

    await request(app)
      .patch(`/api/v1/users/${user._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: "false" })
      .expect(400);

    await request(app)
      .patch(`/api/v1/users/${user._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false, role: "admin" })
      .expect(400);
  });

  it("prevents an admin from deactivating their own account", async () => {
    const response = await request(app)
      .patch(`/api/v1/users/${admin._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(409);

    expect(response.body.message).toContain(
      "deactivate your own account"
    );

    const unchangedAdmin = await User.findById(admin._id);
    expect(unchangedAdmin.isActive).toBe(true);
  });
});

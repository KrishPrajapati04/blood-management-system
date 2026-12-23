import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";


import app from "../app.js";
import User from "../models/User.js";
import BloodStock from "../models/BloodStock.js";
import StockMovement from "../models/StockMovement.js";
import Notification from "../models/Notification.js";
import generateAccessToken from "../utils/generateToken.js";
import { seedBloodStockRecords } from "../utils/seedBloodStockRecords.js";

let mongoReplSet;
let adminToken;
let userToken;
let adminUser;
let normalUser;

beforeAll(async () => {
  process.env.JWT_SECRET = "test-secret-for-restock-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoReplSet = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
    },
  },60000);

  await mongoose.connect(mongoReplSet.getUri());
});

beforeEach(async () => {
  adminUser = await User.create({
    name: "Stock Admin",
    email: "stockadmin@example.com",
    password: "Password123",
    phone: "+919876543210",
    role: "admin",
  });

  normalUser = await User.create({
    name: "Normal User",
    email: "normal@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "O+",
  });

  adminToken = generateAccessToken(adminUser._id);
  userToken = generateAccessToken(normalUser._id);

  await seedBloodStockRecords();
});

afterEach(async () => {
  vi.restoreAllMocks();

  await StockMovement.deleteMany({});
  await Notification.deleteMany({});
  await BloodStock.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoReplSet) {
    await mongoReplSet.stop();
  }
});

describe("PATCH /api/v1/stocks/:bloodGroup/restock", () => {
  it("alerts once when stock transitions into low stock", async () => {
    await User.create({
      name: "Inactive Stock Admin",
      email: "inactive-stock-admin@example.com",
      password: "Password123",
      phone: "+919876543212",
      role: "admin",
      isActive: false,
    });

    await BloodStock.updateOne(
      { bloodGroup: "O+" },
      { $set: { units: 0, minimumUnits: 5 } }
    );

    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ unitsToAdd: 3 })
      .expect(200);

    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ unitsToAdd: 1 })
      .expect(200);

    const notifications = await Notification.find({
      type: "STOCK_LOW",
    });

    expect(notifications).toHaveLength(1);
    expect(notifications[0].recipient.toString()).toBe(adminUser._id.toString());
    expect(await Notification.countDocuments({ recipient: normalUser._id })).toBe(0);
  });

  it("should allow an admin to restock blood", async () => {
    const response = await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(response.body.data.stock.bloodGroup).toBe("O+");

    expect(response.body.data.stock.units).toBe(10);

    expect(response.body.data.stock.status).toBe("available");
    expect(response.body.data.movement.bloodGroup).toBe("O+");

    expect(response.body.data.movement.type).toBe("RESTOCK");

    expect(response.body.data.movement.direction).toBe("IN");

    expect(response.body.data.movement.units).toBe(10);

    expect(response.body.data.movement.balanceAfter).toBe(10);
  });

  it("should add units instead of overwriting them", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(200);

    const response = await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 5,
      })
      .expect(200);

    expect(response.body.data.stock.units).toBe(15);
  });

  it("should record who restocked the inventory", async () => {
    await request(app)
      .patch("/api/v1/stocks/A%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 8,
      })
      .expect(200);

    const stock = await BloodStock.findOne({
      bloodGroup: "A+",
    });

    expect(stock.lastUpdatedBy.toString()).toBe(adminUser._id.toString());

    expect(stock.lastRestockedAt).not.toBeNull();
  });

  it("should reject a normal user", async () => {
    const response = await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(403);

    expect(response.body.success).toBe(false);
  });

  it("should reject an unauthenticated request", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .send({
        unitsToAdd: 10,
      })
      .expect(401);
  });

  it("should reject zero or negative restock units", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 0,
      })
      .expect(400);

    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: -5,
      })
      .expect(400);
  });

  it("should reject fractional restock units", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 2.5,
      })
      .expect(400);
  });

  it("should reject an invalid blood group", async () => {
    const response = await request(app)
      .patch("/api/v1/stocks/X%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "Invalid blood group",
    });
  });

  it("should handle simultaneous restocks without losing units", async () => {
    const firstRequest = request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      });

    const secondRequest = request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 7,
      });

    const [firstResponse, secondResponse] = await Promise.all([
      firstRequest,
      secondRequest,
    ]);

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    const stock = await BloodStock.findOne({
      bloodGroup: "O+",
    });

    expect(stock.units).toBe(17);
  });
  it("should create a stock movement audit record", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 12,
      })
      .expect(200);

    const movements = await StockMovement.find({
      bloodGroup: "O+",
    });

    expect(movements).toHaveLength(1);

    const movement = movements[0];

    expect(movement.type).toBe("RESTOCK");
    expect(movement.direction).toBe("IN");
    expect(movement.units).toBe(12);
    expect(movement.balanceAfter).toBe(12);

    expect(movement.performedBy.toString()).toBe(adminUser._id.toString());
  });
  it("should preserve a history of multiple restocks", async () => {
    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(200);

    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 5,
      })
      .expect(200);

    const movements = await StockMovement.find({
      bloodGroup: "O+",
    }).sort({
      createdAt: 1,
    });

    expect(movements).toHaveLength(2);

    expect(movements[0].units).toBe(10);
    expect(movements[0].balanceAfter).toBe(10);

    expect(movements[1].units).toBe(5);
    expect(movements[1].balanceAfter).toBe(15);
  });
  it("should roll back stock changes if audit creation fails", async () => {
    vi.spyOn(StockMovement, "create").mockRejectedValueOnce(
      new Error("Simulated audit failure"),
    );

    await request(app)
      .patch("/api/v1/stocks/O%2B/restock")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        unitsToAdd: 10,
      })
      .expect(500);

    const stock = await BloodStock.findOne({
      bloodGroup: "O+",
    });

    expect(stock.units).toBe(0);

    const movementCount = await StockMovement.countDocuments({
      bloodGroup: "O+",
    });

    expect(movementCount).toBe(0);
  });
});

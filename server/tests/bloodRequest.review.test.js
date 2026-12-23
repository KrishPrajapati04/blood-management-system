import mongoose from "mongoose";
import request from "supertest";
import {
  MongoMemoryReplSet,
} from "mongodb-memory-server";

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
import BloodRequest from "../models/BloodRequest.js";
import BloodStock from "../models/BloodStock.js";
import Notification from "../models/Notification.js";
import StockMovement from "../models/StockMovement.js";

import generateAccessToken from "../utils/generateToken.js";

let mongoReplSet;

let admin;
let normalUser;

let adminToken;
let userToken;

let pendingRequest;

const futureDate = () => {
  const date = new Date();

  date.setDate(date.getDate() + 5);

  return date;
};

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-request-review-tests-123456789";

  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoReplSet = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
    },
  });

  await mongoose.connect(mongoReplSet.getUri());
});

beforeEach(async () => {
  admin = await User.create({
    name: "Review Admin",
    email: "reviewadmin@example.com",
    password: "Password123",
    phone: "+919876543210",
    role: "admin",
  });

  normalUser = await User.create({
    name: "Review User",
    email: "reviewuser@example.com",
    password: "Password123",
    phone: "+919876543211",
    bloodGroup: "O+",
  });

  adminToken = generateAccessToken(admin._id);
  userToken = generateAccessToken(normalUser._id);

  await BloodStock.create({
    bloodGroup: "O+",
    units: 20,
    minimumUnits: 5,
  });

  pendingRequest = await BloodRequest.create({
    requester: normalUser._id,
    patientName: "Review Patient",
    bloodGroup: "O+",
    unitsRequested: 3,
    urgency: "URGENT",
    hospitalName: "Review Hospital",
    neededBy: futureDate(),
  });
});

afterEach(async () => {
  vi.restoreAllMocks();

  await Notification.deleteMany({});
  await StockMovement.deleteMany({});
  await BloodRequest.deleteMany({});
  await BloodStock.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoReplSet) {
    await mongoReplSet.stop();
  }
});

describe("Blood request review", () => {
  it("should allow an admin to approve a pending request", async () => {
    const response = await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(200);

    expect(
      response.body.data.request.status
    ).toBe("APPROVED");

    expect(
      response.body.data.request.reviewedBy
        .email
    ).toBe("reviewadmin@example.com");

    expect(
      response.body.data.request.reviewedAt
    ).not.toBeNull();

    const notifications = await Notification.find({
      relatedRequest: pendingRequest._id,
    });

    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe(
      "REQUEST_APPROVED"
    );
    expect(notifications[0].title).toBe(
      "Blood Request Approved"
    );
    expect(notifications[0].message).toBe(
      "Your request for 3 units of O+ blood has been approved."
    );
    expect(
      notifications[0].recipient.toString()
    ).toBe(normalUser._id.toString());
    expect(
      notifications[0].relatedRequest.toString()
    ).toBe(pendingRequest._id.toString());
    expect(notifications[0].isRead).toBe(false);
  });

  it("should allow an admin to reject a pending request", async () => {
    const response = await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/reject`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({
        adminNote: "Request details could not be verified.",
      })
      .expect(200);

    expect(
      response.body.data.request.status
    ).toBe("REJECTED");

    expect(
      response.body.data.request.adminNote
    ).toBe(
      "Request details could not be verified."
    );

    const notifications = await Notification.find({
      relatedRequest: pendingRequest._id,
    });

    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe(
      "REQUEST_REJECTED"
    );
    expect(notifications[0].title).toBe(
      "Blood Request Rejected"
    );
    expect(notifications[0].message).toBe(
      "Your request for 3 units of O+ blood has been rejected."
    );
    expect(notifications[0].message).not.toContain(
      "Request details could not be verified."
    );
    expect(
      notifications[0].recipient.toString()
    ).toBe(normalUser._id.toString());
    expect(
      notifications[0].relatedRequest.toString()
    ).toBe(pendingRequest._id.toString());
  });

  it("should not change stock when approving a request", async () => {
    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(200);

    const stock = await BloodStock.findOne({
      bloodGroup: "O+",
    });

    expect(stock.units).toBe(20);
  });

  it("should not create stock movement when approving", async () => {
    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(200);

    expect(
      await StockMovement.countDocuments()
    ).toBe(0);
  });

  it("should reject approval by a normal user", async () => {
    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${userToken}`
      )
      .send({})
      .expect(403);
  });

  it("should reject unauthenticated approval", async () => {
    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .send({})
      .expect(401);
  });

  it("should require a reason when rejecting", async () => {
    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/reject`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(400);

    expect(
      await Notification.countDocuments()
    ).toBe(0);
  });

  it("should not approve an already approved request", async () => {
    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(200);

    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(409);

    expect(
      await Notification.countDocuments({
        relatedRequest: pendingRequest._id,
      })
    ).toBe(1);
  });

  it("should roll back approval when notification creation fails", async () => {
    vi.spyOn(Notification, "create").mockRejectedValueOnce(
      new Error("Simulated notification failure")
    );

    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(500);

    const bloodRequest = await BloodRequest.findById(
      pendingRequest._id
    );

    expect(bloodRequest.status).toBe("PENDING");
    expect(bloodRequest.reviewedBy).toBeNull();
    expect(bloodRequest.reviewedAt).toBeNull();
    expect(bloodRequest.adminNote).toBeNull();
    expect(
      await Notification.countDocuments()
    ).toBe(0);
    expect(
      await StockMovement.countDocuments()
    ).toBe(0);
  });

  it("should roll back rejection when notification creation fails", async () => {
    vi.spyOn(Notification, "create").mockRejectedValueOnce(
      new Error("Simulated notification failure")
    );

    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/reject`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({
        adminNote: "Request details could not be verified.",
      })
      .expect(500);

    const bloodRequest = await BloodRequest.findById(
      pendingRequest._id
    );

    expect(bloodRequest.status).toBe("PENDING");
    expect(bloodRequest.reviewedBy).toBeNull();
    expect(bloodRequest.reviewedAt).toBeNull();
    expect(bloodRequest.adminNote).toBeNull();
    expect(
      await Notification.countDocuments()
    ).toBe(0);
  });

  it("should not reject an approved request", async () => {
    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(200);

    await request(app)
      .patch(
        `/api/v1/requests/${pendingRequest._id}/reject`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({
        adminNote: "Trying invalid transition.",
      })
      .expect(409);
  });

  it("should reject invalid request IDs", async () => {
    await request(app)
      .patch(
        "/api/v1/requests/not-a-valid-id/approve"
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(400);
  });

  it("should return 404 for a missing request", async () => {
    const missingId =
      new mongoose.Types.ObjectId();

    await request(app)
      .patch(
        `/api/v1/requests/${missingId}/approve`
      )
      .set(
        "Authorization",
        `Bearer ${adminToken}`
      )
      .send({})
      .expect(404);
  });
});

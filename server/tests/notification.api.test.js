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
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import generateAccessToken from "../utils/generateToken.js";

let mongoServer;
let user;
let otherUser;
let userToken;
let otherUserToken;

const notificationData = (recipient, overrides = {}) => ({
  recipient,
  type: "REQUEST_APPROVED",
  title: "Blood request approved",
  message: "Your blood request has been approved.",
  ...overrides,
});

beforeAll(async () => {
  process.env.JWT_SECRET =
    "test-secret-for-notification-api-tests-123456789";
  process.env.JWT_ACCESS_EXPIRES_IN = "1h";

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  [user, otherUser] = await User.create([
    {
      name: "Notification User",
      email: "notificationuser@example.com",
      password: "Password123",
      phone: "+919876543210",
      bloodGroup: "O+",
    },
    {
      name: "Other Notification User",
      email: "othernotificationuser@example.com",
      password: "Password123",
      phone: "+919876543211",
      bloodGroup: "A+",
    },
  ]);

  userToken = generateAccessToken(user._id);
  otherUserToken = generateAccessToken(otherUser._id);
});

afterEach(async () => {
  await Notification.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("GET /api/v1/notifications", () => {
  it("rejects unauthenticated requests", async () => {
    await request(app)
      .get("/api/v1/notifications")
      .expect(401);
  });

  it("returns only the authenticated user's notifications", async () => {
    await Notification.create([
      notificationData(user._id),
      notificationData(otherUser._id),
    ]);

    const response = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.notifications).toHaveLength(1);
    expect(
      response.body.data.notifications[0].recipient
    ).toBe(user._id.toString());
    expect(response.body.data.pagination.total).toBe(1);
  });

  it("sorts notifications newest first", async () => {
    await Notification.create([
      notificationData(user._id, {
        title: "Older",
        createdAt: new Date(Date.now() - 60_000),
      }),
      notificationData(user._id, {
        title: "Newer",
        createdAt: new Date(),
      }),
    ]);

    const response = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(
      response.body.data.notifications.map(
        (notification) => notification.title
      )
    ).toEqual(["Newer", "Older"]);
  });

  it("supports pagination", async () => {
    await Notification.create(
      [1, 2, 3].map((number) =>
        notificationData(user._id, { title: `Notification ${number}` })
      )
    );

    const response = await request(app)
      .get("/api/v1/notifications?page=2&limit=2")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.data.notifications).toHaveLength(1);
    expect(response.body.data.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasPreviousPage: true,
      hasNextPage: false,
    });
  });

  it("filters by read state", async () => {
    await Notification.create([
      notificationData(user._id, { isRead: true, readAt: new Date() }),
      notificationData(user._id),
    ]);

    const readResponse = await request(app)
      .get("/api/v1/notifications?isRead=true")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    const unreadResponse = await request(app)
      .get("/api/v1/notifications?isRead=false")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(readResponse.body.data.notifications).toHaveLength(1);
    expect(readResponse.body.data.notifications[0].isRead).toBe(true);
    expect(unreadResponse.body.data.notifications).toHaveLength(1);
    expect(unreadResponse.body.data.notifications[0].isRead).toBe(false);
  });

  it("rejects invalid and unknown query parameters", async () => {
    await request(app)
      .get("/api/v1/notifications?isRead=yes")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(400);

    await request(app)
      .get("/api/v1/notifications?page=0")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(400);

    await request(app)
      .get("/api/v1/notifications?limit=51")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(400);

    await request(app)
      .get("/api/v1/notifications?recipient=someone")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(400);
  });
});

describe("GET /api/v1/notifications/unread-count", () => {
  it("rejects unauthenticated requests", async () => {
    await request(app)
      .get("/api/v1/notifications/unread-count")
      .expect(401);
  });

  it("counts only the authenticated user's unread notifications", async () => {
    await Notification.create([
      notificationData(user._id),
      notificationData(user._id),
      notificationData(user._id, {
        isRead: true,
        readAt: new Date(),
      }),
      notificationData(otherUser._id),
    ]);

    const response = await request(app)
      .get("/api/v1/notifications/unread-count")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      data: { unreadCount: 2 },
    });
  });
});

describe("PATCH /api/v1/notifications/:notificationId/read", () => {
  it("rejects unauthenticated requests", async () => {
    const notification = await Notification.create(
      notificationData(user._id)
    );

    await request(app)
      .patch(`/api/v1/notifications/${notification._id}/read`)
      .expect(401);
  });

  it("marks an owned unread notification as read", async () => {
    const notification = await Notification.create(
      notificationData(user._id)
    );

    const response = await request(app)
      .patch(`/api/v1/notifications/${notification._id}/read`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.data.notification.isRead).toBe(true);
    expect(response.body.data.notification.readAt).toEqual(
      expect.any(String)
    );

    const savedNotification = await Notification.findById(
      notification._id
    );
    expect(savedNotification.isRead).toBe(true);
    expect(savedNotification.readAt).not.toBeNull();
  });

  it("is idempotent without changing the original readAt", async () => {
    const notification = await Notification.create(
      notificationData(user._id)
    );

    const firstResponse = await request(app)
      .patch(`/api/v1/notifications/${notification._id}/read`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    const firstReadAt = firstResponse.body.data.notification.readAt;

    const secondResponse = await request(app)
      .patch(`/api/v1/notifications/${notification._id}/read`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(secondResponse.body.data.notification.readAt).toBe(firstReadAt);
  });

  it("returns 404 when another user owns the notification", async () => {
    const notification = await Notification.create(
      notificationData(otherUser._id)
    );

    await request(app)
      .patch(`/api/v1/notifications/${notification._id}/read`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(404);

    const unchanged = await Notification.findById(notification._id);
    expect(unchanged.isRead).toBe(false);
    expect(unchanged.readAt).toBeNull();
  });

  it("rejects invalid IDs and returns 404 for missing notifications", async () => {
    await request(app)
      .patch("/api/v1/notifications/not-an-object-id/read")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(400);

    await request(app)
      .patch(
        `/api/v1/notifications/${new mongoose.Types.ObjectId()}/read`
      )
      .set("Authorization", `Bearer ${userToken}`)
      .expect(404);
  });
});

describe("PATCH /api/v1/notifications/read-all", () => {
  it("rejects unauthenticated requests", async () => {
    await request(app)
      .patch("/api/v1/notifications/read-all")
      .expect(401);
  });

  it("marks only the user's unread notifications as read", async () => {
    await Notification.create([
      notificationData(user._id),
      notificationData(user._id),
      notificationData(user._id, {
        isRead: true,
        readAt: new Date(),
      }),
      notificationData(otherUser._id),
    ]);

    const response = await request(app)
      .patch("/api/v1/notifications/read-all")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.data.updatedCount).toBe(2);

    const userNotifications = await Notification.find({
      recipient: user._id,
    });
    const otherNotifications = await Notification.find({
      recipient: otherUser._id,
    });

    expect(userNotifications.every((item) => item.isRead)).toBe(true);
    expect(
      userNotifications.every((item) => item.readAt instanceof Date)
    ).toBe(true);
    expect(otherNotifications[0].isRead).toBe(false);
    expect(otherNotifications[0].readAt).toBeNull();
  });

  it("returns zero when the user has no unread notifications", async () => {
    await Notification.create(
      notificationData(user._id, {
        isRead: true,
        readAt: new Date(),
      })
    );

    const response = await request(app)
      .patch("/api/v1/notifications/read-all")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.data.updatedCount).toBe(0);
  });
});

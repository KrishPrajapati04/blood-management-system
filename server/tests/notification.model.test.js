import mongoose from "mongoose";

import {
  describe,
  expect,
  it,
} from "vitest";

import Notification from "../models/Notification.js";

const recipientId = new mongoose.Types.ObjectId();
const relatedRequestId = new mongoose.Types.ObjectId();

const createValidNotification = () => ({
  recipient: recipientId,
  type: "REQUEST_APPROVED",
  title: "Blood request approved",
  message: "Your blood request has been approved.",
  relatedRequest: relatedRequestId,
});

describe("Notification model", () => {
  it("should create a valid notification", async () => {
    const notification = new Notification(
      createValidNotification()
    );

    await expect(
      notification.validate()
    ).resolves.toBeUndefined();
  });

  it("should default isRead to false", async () => {
    const notification = new Notification(
      createValidNotification()
    );

    await notification.validate();

    expect(notification.isRead).toBe(false);
  });

  it("should default readAt to null", async () => {
    const notification = new Notification(
      createValidNotification()
    );

    await notification.validate();

    expect(notification.readAt).toBeNull();
  });

  it("should require a recipient", async () => {
    const data = createValidNotification();

    delete data.recipient;

    const notification = new Notification(data);

    await expect(
      notification.validate()
    ).rejects.toThrow();
  });

  it("should reject an invalid notification type", async () => {
    const notification = new Notification({
      ...createValidNotification(),
      type: "INVALID",
    });

    await expect(
      notification.validate()
    ).rejects.toThrow();
  });

  it("should require a title", async () => {
    const data = createValidNotification();

    delete data.title;

    const notification = new Notification(data);

    await expect(
      notification.validate()
    ).rejects.toThrow();
  });

  it("should require a message", async () => {
    const data = createValidNotification();

    delete data.message;

    const notification = new Notification(data);

    await expect(
      notification.validate()
    ).rejects.toThrow();
  });

  it("should accept REQUEST_REJECTED", async () => {
    const notification = new Notification({
      ...createValidNotification(),
      type: "REQUEST_REJECTED",
    });

    await expect(
      notification.validate()
    ).resolves.toBeUndefined();
  });

  it("should accept REQUEST_FULFILLED", async () => {
    const notification = new Notification({
      ...createValidNotification(),
      type: "REQUEST_FULFILLED",
    });

    await expect(
      notification.validate()
    ).resolves.toBeUndefined();
  });

  it("should reject a title longer than 100 characters", async () => {
    const notification = new Notification({
      ...createValidNotification(),
      title: "a".repeat(101),
    });

    await expect(
      notification.validate()
    ).rejects.toThrow();
  });

  it("should reject a message longer than 300 characters", async () => {
    const notification = new Notification({
      ...createValidNotification(),
      message: "a".repeat(301),
    });

    await expect(
      notification.validate()
    ).rejects.toThrow();
  });

  it("should allow relatedRequest to be null", async () => {
    const notification = new Notification({
      ...createValidNotification(),
      relatedRequest: null,
    });

    await expect(
      notification.validate()
    ).resolves.toBeUndefined();
  });

  it("should remove __v from JSON output", () => {
    const notification = new Notification(
      createValidNotification()
    );

    notification.__v = 0;

    const json = notification.toJSON();

    expect(json.__v).toBeUndefined();
  });
});

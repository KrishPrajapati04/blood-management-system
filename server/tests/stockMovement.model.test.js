import mongoose from "mongoose";

import {
  describe,
  expect,
  it,
} from "vitest";

import StockMovement from "../models/StockMovement.js";

const adminId = new mongoose.Types.ObjectId();

describe("StockMovement model", () => {
  it("should create a valid restock movement", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "RESTOCK",
      direction: "IN",
      units: 10,
      balanceAfter: 25,
      performedBy: adminId,
    });

    await movement.validate();

    expect(movement.bloodGroup).toBe("O+");
    expect(movement.type).toBe("RESTOCK");
    expect(movement.direction).toBe("IN");
    expect(movement.units).toBe(10);
    expect(movement.balanceAfter).toBe(25);
    expect(movement.performedBy).toEqual(adminId);
  });

  it("should allow a future request fulfillment movement", async () => {
    const movement = new StockMovement({
      bloodGroup: "A+",
      type: "REQUEST_FULFILLMENT",
      direction: "OUT",
      units: 2,
      balanceAfter: 8,
      performedBy: adminId,
      relatedRequest: new mongoose.Types.ObjectId(),
    });

    await expect(
      movement.validate()
    ).resolves.toBeUndefined();
  });

  it("should reject an invalid blood group", async () => {
    const movement = new StockMovement({
      bloodGroup: "X+",
      type: "RESTOCK",
      direction: "IN",
      units: 5,
      balanceAfter: 10,
      performedBy: adminId,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should reject an invalid movement type", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "INVALID",
      direction: "IN",
      units: 5,
      balanceAfter: 10,
      performedBy: adminId,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should reject an invalid direction", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "RESTOCK",
      direction: "SIDEWAYS",
      units: 5,
      balanceAfter: 10,
      performedBy: adminId,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should reject zero movement units", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "RESTOCK",
      direction: "IN",
      units: 0,
      balanceAfter: 10,
      performedBy: adminId,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should reject negative movement units", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "RESTOCK",
      direction: "IN",
      units: -5,
      balanceAfter: 10,
      performedBy: adminId,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should reject fractional movement units", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "RESTOCK",
      direction: "IN",
      units: 2.5,
      balanceAfter: 10,
      performedBy: adminId,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should reject a negative balance", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "REQUEST_FULFILLMENT",
      direction: "OUT",
      units: 5,
      balanceAfter: -1,
      performedBy: adminId,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should require the user who performed the movement", async () => {
    const movement = new StockMovement({
      bloodGroup: "O+",
      type: "RESTOCK",
      direction: "IN",
      units: 5,
      balanceAfter: 10,
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should use null defaults for optional references", async () => {
    const movement = new StockMovement({
      bloodGroup: "B+",
      type: "RESTOCK",
      direction: "IN",
      units: 5,
      balanceAfter: 10,
      performedBy: adminId,
    });

    await movement.validate();

    expect(movement.relatedRequest).toBeNull();
    expect(movement.note).toBeNull();
  });

  it("should reject a note longer than 250 characters", async () => {
    const movement = new StockMovement({
      bloodGroup: "AB+",
      type: "ADJUSTMENT",
      direction: "IN",
      units: 3,
      balanceAfter: 8,
      performedBy: adminId,
      note: "a".repeat(251),
    });

    await expect(
      movement.validate()
    ).rejects.toThrow();
  });

  it("should remove __v from JSON output", () => {
    const movement = new StockMovement({
      bloodGroup: "O-",
      type: "RESTOCK",
      direction: "IN",
      units: 4,
      balanceAfter: 9,
      performedBy: adminId,
    });

    const json = movement.toJSON();

    expect(json.__v).toBeUndefined();
  });
});
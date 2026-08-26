import mongoose from "mongoose";

import {
  describe,
  expect,
  it,
} from "vitest";

import BloodRequest from "../models/BloodRequest.js";

const requesterId =
  new mongoose.Types.ObjectId();

const createValidRequest = () => ({
  requester: requesterId,
  patientName: "Test Patient",
  bloodGroup: "O+",
  unitsRequested: 2,
  urgency: "URGENT",
  hospitalName: "Test Hospital",
  neededBy: new Date("2026-09-01"),
});

describe("BloodRequest model", () => {
  it("should create a valid blood request", async () => {
    const request = new BloodRequest(
      createValidRequest()
    );

    await request.validate();

    expect(request.patientName).toBe(
      "Test Patient"
    );

    expect(request.bloodGroup).toBe("O+");
    expect(request.unitsRequested).toBe(2);
    expect(request.urgency).toBe("URGENT");
  });

  it("should default status to PENDING", async () => {
    const request = new BloodRequest(
      createValidRequest()
    );

    await request.validate();

    expect(request.status).toBe("PENDING");
  });

  it("should default review fields to null", async () => {
    const request = new BloodRequest(
      createValidRequest()
    );

    await request.validate();

    expect(request.reviewedBy).toBeNull();
    expect(request.reviewedAt).toBeNull();
    expect(request.fulfilledAt).toBeNull();
    expect(request.adminNote).toBeNull();
    expect(request.cancelledAt).toBeNull();
    expect(request.cancellationReason).toBeNull();
  });

  it("should reject an invalid blood group", async () => {
    const request = new BloodRequest({
      ...createValidRequest(),
      bloodGroup: "X+",
    });

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should reject zero requested units", async () => {
    const request = new BloodRequest({
      ...createValidRequest(),
      unitsRequested: 0,
    });

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should reject negative requested units", async () => {
    const request = new BloodRequest({
      ...createValidRequest(),
      unitsRequested: -2,
    });

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should reject fractional requested units", async () => {
    const request = new BloodRequest({
      ...createValidRequest(),
      unitsRequested: 1.5,
    });

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should reject an invalid urgency", async () => {
    const request = new BloodRequest({
      ...createValidRequest(),
      urgency: "EXTREME",
    });

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should reject an invalid status", async () => {
    const request = new BloodRequest({
      ...createValidRequest(),
      status: "UNKNOWN",
    });

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should require a requester", async () => {
    const data = createValidRequest();

    delete data.requester;

    const request = new BloodRequest(data);

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should require patient name", async () => {
    const data = createValidRequest();

    delete data.patientName;

    const request = new BloodRequest(data);

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should require hospital name", async () => {
    const data = createValidRequest();

    delete data.hospitalName;

    const request = new BloodRequest(data);

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should require neededBy date", async () => {
    const data = createValidRequest();

    delete data.neededBy;

    const request = new BloodRequest(data);

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should reject admin notes longer than 500 characters", async () => {
    const request = new BloodRequest({
      ...createValidRequest(),
      adminNote: "a".repeat(501),
    });

    await expect(
      request.validate()
    ).rejects.toThrow();
  });

  it("should remove __v from JSON output", () => {
    const request = new BloodRequest(
      createValidRequest()
    );

    const json = request.toJSON();

    expect(json.__v).toBeUndefined();
  });
  
  it("should reject cancellation reasons longer than 300 characters", async () => {
  const request = new BloodRequest({
    ...createValidRequest(),
    cancellationReason: "a".repeat(301),
  });

  await expect(
    request.validate()
  ).rejects.toThrow();
});
});
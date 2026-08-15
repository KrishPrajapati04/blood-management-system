import request from "supertest";
import mongoose from "mongoose";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import app from "../app.js";

describe("GET /api/v1/health", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should return 200 when the database is connected", async () => {
    vi.spyOn(
      mongoose.connection,
      "readyState",
      "get"
    ).mockReturnValue(1);

    const response = await request(app)
      .get("/api/v1/health")
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: "Blood Management API is healthy",
      database: "connected",
    });
  });

  it("should return 503 when the database is disconnected", async () => {
    vi.spyOn(
      mongoose.connection,
      "readyState",
      "get"
    ).mockReturnValue(0);

    const response = await request(app)
      .get("/api/v1/health")
      .expect(503);

    expect(response.body).toEqual({
      success: false,
      message: "API is running but database is unavailable",
      database: "disconnected",
    });
  });
});
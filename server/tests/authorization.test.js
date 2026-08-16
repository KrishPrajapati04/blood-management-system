import express from "express";
import request from "supertest";
import {
  describe,
  expect,
  it,
} from "vitest";

import { authorizeRoles } from "../middleware/adminMiddleware.js";

const createTestApp = (user) => {
  const app = express();

  app.get(
    "/admin-only",
    (req, res, next) => {
      if (user) {
        req.user = user;
      }

      next();
    },
    authorizeRoles("admin"),
    (req, res) => {
      res.status(200).json({
        success: true,
        message: "Admin access granted",
      });
    }
  );

  return app;
};

describe("authorizeRoles middleware", () => {
  it("should allow an admin user", async () => {
    const app = createTestApp({
      role: "admin",
    });

    const response = await request(app)
      .get("/admin-only")
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: "Admin access granted",
    });
  });

  it("should reject a normal user", async () => {
    const app = createTestApp({
      role: "user",
    });

    const response = await request(app)
      .get("/admin-only")
      .expect(403);

    expect(response.body).toEqual({
      success: false,
      message: "You do not have permission to perform this action",
    });
  });

  it("should reject an unauthenticated request", async () => {
    const app = createTestApp(null);

    const response = await request(app)
      .get("/admin-only")
      .expect(401);

    expect(response.body).toEqual({
      success: false,
      message: "Authentication required",
    });
  });
});
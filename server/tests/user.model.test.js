import {
  describe,
  expect,
  it,
} from "vitest";

import User from "../models/User.js";

describe("User model", () => {
  it("should create a valid user model", async () => {
    const user = new User({
      name: "Test User",
      email: "TEST@example.com",
      password: "Password123",
      phone: "+919876543210",
      bloodGroup: "O+",
    });

    await user.validate();

    expect(user.name).toBe("Test User");
    expect(user.email).toBe("test@example.com");
    expect(user.role).toBe("user");
    expect(user.isActive).toBe(true);
  });

  it("should reject an invalid blood group", async () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      password: "Password123",
      phone: "+919876543210",
      bloodGroup: "X+",
    });

    await expect(user.validate()).rejects.toThrow();
  });

  it("should reject a password shorter than 8 characters", async () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      password: "1234567",
      phone: "+919876543210",
      bloodGroup: "A+",
    });

    await expect(user.validate()).rejects.toThrow();
  });

  it("should require a blood group for normal users", async () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      password: "Password123",
      phone: "+919876543210",
    });

    await expect(user.validate()).rejects.toThrow();
  });

  it("should allow an admin without a blood group", async () => {
    const admin = new User({
      name: "Admin User",
      email: "admin@example.com",
      password: "Password123",
      phone: "+919876543210",
      role: "admin",
    });

    await expect(admin.validate()).resolves.toBeUndefined();
  });

  it("should exclude password from JSON output", () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      password: "Password123",
      phone: "+919876543210",
      bloodGroup: "B+",
    });

    const json = user.toJSON();

    expect(json.password).toBeUndefined();
  });
});
import {
  describe,
  expect,
  it,
} from "vitest";

import BloodStock from "../models/BloodStock.js";

describe("BloodStock model", () => {
  it("should create valid blood stock", async () => {
    const stock = new BloodStock({
      bloodGroup: "O+",
      units: 10,
      minimumUnits: 5,
    });

    await stock.validate();

    expect(stock.bloodGroup).toBe("O+");
    expect(stock.units).toBe(10);
    expect(stock.minimumUnits).toBe(5);
  });

  it("should use default values", async () => {
    const stock = new BloodStock({
      bloodGroup: "A+",
    });

    await stock.validate();

    expect(stock.units).toBe(0);
    expect(stock.minimumUnits).toBe(5);
    expect(stock.lastRestockedAt).toBeNull();
    expect(stock.lastUpdatedBy).toBeNull();
  });

  it("should reject an invalid blood group", async () => {
    const stock = new BloodStock({
      bloodGroup: "X+",
      units: 10,
    });

    await expect(stock.validate()).rejects.toThrow();
  });

  it("should reject negative units", async () => {
    const stock = new BloodStock({
      bloodGroup: "B+",
      units: -1,
    });

    await expect(stock.validate()).rejects.toThrow();
  });

  it("should reject fractional units", async () => {
    const stock = new BloodStock({
      bloodGroup: "AB+",
      units: 2.5,
    });

    await expect(stock.validate()).rejects.toThrow();
  });

  it("should reject negative minimum units", async () => {
    const stock = new BloodStock({
      bloodGroup: "O-",
      units: 10,
      minimumUnits: -1,
    });

    await expect(stock.validate()).rejects.toThrow();
  });

  it("should report available status", () => {
    const stock = new BloodStock({
      bloodGroup: "A-",
      units: 10,
      minimumUnits: 5,
    });

    expect(stock.status).toBe("available");
  });

  it("should report low stock status", () => {
    const stock = new BloodStock({
      bloodGroup: "B-",
      units: 4,
      minimumUnits: 5,
    });

    expect(stock.status).toBe("low_stock");
  });

  it("should report low stock at the threshold", () => {
    const stock = new BloodStock({
      bloodGroup: "AB-",
      units: 5,
      minimumUnits: 5,
    });

    expect(stock.status).toBe("low_stock");
  });

  it("should report out of stock status", () => {
    const stock = new BloodStock({
      bloodGroup: "O+",
      units: 0,
      minimumUnits: 5,
    });

    expect(stock.status).toBe("out_of_stock");
  });

  it("should include virtual status in JSON output", () => {
    const stock = new BloodStock({
      bloodGroup: "A+",
      units: 2,
      minimumUnits: 5,
    });

    const json = stock.toJSON();

    expect(json.status).toBe("low_stock");
  });
});
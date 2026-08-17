import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import BloodStock from "../models/BloodStock.js";
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import { seedBloodStockRecords } from "../utils/seedBloodStockRecords.js";

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();

  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  await BloodStock.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Blood stock seeder", () => {
  it("should create all eight blood groups", async () => {
    const result = await seedBloodStockRecords();

    expect(result.created).toBe(8);

    const stocks = await BloodStock.find({});

    expect(stocks).toHaveLength(8);

    const storedBloodGroups = stocks.map(
      (stock) => stock.bloodGroup
    );

    expect(storedBloodGroups.sort()).toEqual(
      [...BLOOD_GROUPS].sort()
    );
  });

  it("should initialize new stock with safe defaults", async () => {
    await seedBloodStockRecords();

    const stocks = await BloodStock.find({});

    for (const stock of stocks) {
      expect(stock.units).toBe(0);
      expect(stock.minimumUnits).toBe(5);
      expect(stock.lastRestockedAt).toBeNull();
      expect(stock.lastUpdatedBy).toBeNull();
    }
  });

  it("should not create duplicate records when run twice", async () => {
    await seedBloodStockRecords();

    const secondRun = await seedBloodStockRecords();

    expect(secondRun.created).toBe(0);

    const count = await BloodStock.countDocuments();

    expect(count).toBe(8);
  });

  it("should not overwrite existing stock values", async () => {
    await seedBloodStockRecords();

    await BloodStock.updateOne(
      { bloodGroup: "O+" },
      {
        $set: {
          units: 18,
          minimumUnits: 7,
        },
      }
    );

    await seedBloodStockRecords();

    const stock = await BloodStock.findOne({
      bloodGroup: "O+",
    });

    expect(stock.units).toBe(18);
    expect(stock.minimumUnits).toBe(7);
  });
});
import dotenv from "dotenv";
import mongoose from "mongoose";

import connectDatabase from "../config/db.js";
import { seedBloodStockRecords } from "../utils/seedBloodStockRecords.js";

dotenv.config();

const run = async () => {
  try {
    await connectDatabase();

    const result = await seedBloodStockRecords();

    console.log("Blood stock seed completed.");
    console.log(`Created: ${result.created}`);
    console.log(`Already existing: ${result.existing}`);
  } catch (error) {
    console.error(
      `Blood stock seed failed: ${error.message}`
    );

    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }
};

run();
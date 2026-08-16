import dotenv from "dotenv";
import mongoose from "mongoose";

import connectDatabase from "../config/db.js";
import User from "../models/User.js";

dotenv.config();

const createAdmin = async () => {
  try {
    const {
      ADMIN_NAME,
      ADMIN_EMAIL,
      ADMIN_PASSWORD,
      ADMIN_PHONE,
    } = process.env;

    if (
      !ADMIN_NAME ||
      !ADMIN_EMAIL ||
      !ADMIN_PASSWORD ||
      !ADMIN_PHONE
    ) {
      throw new Error(
        "ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_PHONE are required"
      );
    }

    await connectDatabase();

    const normalizedEmail = ADMIN_EMAIL.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      if (existingUser.role === "admin") {
        console.log(
          `Admin account already exists: ${normalizedEmail}`
        );

        return;
      }

      throw new Error(
        "A normal user already exists with this admin email"
      );
    }

    const admin = await User.create({
      name: ADMIN_NAME.trim(),
      email: normalizedEmail,
      password: ADMIN_PASSWORD,
      phone: ADMIN_PHONE.trim(),
      role: "admin",
    });

    console.log(`Admin created successfully: ${admin.email}`);
  } catch (error) {
    console.error(`Admin creation failed: ${error.message}`);

    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

createAdmin();
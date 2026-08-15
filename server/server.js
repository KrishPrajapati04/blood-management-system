import mongoose from "mongoose";

import app from "./app.js";
import env from "./config/env.js";
import connectDatabase from "./config/db.js";

let server;

const startServer = async () => {
  try {
    await connectDatabase();

    server = app.listen(env.port, () => {
      console.log(
        `Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`
      );
    });
  } catch (error) {
    console.error("Application startup failed.");
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);

  try {
    await mongoose.connection.close();
    console.log("MongoDB connection closed.");

    if (server) {
      server.close(() => {
        console.log("HTTP server closed.");
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error("Error during shutdown:", error.message);
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
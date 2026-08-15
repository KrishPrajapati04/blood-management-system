import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";

import env from "./config/env.js";
import {
  notFound,
  errorHandler,
} from "./middleware/errorMiddleware.js";

const app = express();

/*
 * Security
 */
app.disable("x-powered-by");
app.use(helmet());

/*
 * CORS
 */
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);

/*
 * Request body parsing
 */
app.use(
  express.json({
    limit: "10kb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "10kb",
  })
);

/*
 * Development request logging
 */
if (env.nodeEnv !== "test") {
  app.use(morgan("dev"));
}

/*
 * Health check
 */
app.get("/api/v1/health", (req, res) => {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected
      ? "Blood Management API is healthy"
      : "API is running but database is unavailable",
    database: databaseConnected
      ? "connected"
      : "disconnected",
  });
});

/*
 * Unknown routes
 */
app.use(notFound);

/*
 * Global error handler
 */
app.use(errorHandler);

export default app;
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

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
  res.status(200).json({
    success: true,
    message: "Blood Management API is running",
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
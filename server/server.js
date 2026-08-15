import app from "./app.js";
import env from "./config/env.js";

const server = app.listen(env.port, () => {
  console.log(
    `Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`
  );
});

const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);

  server.close(() => {
    console.log("HTTP server closed.");
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
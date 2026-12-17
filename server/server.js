import dotenv from "dotenv";

import app from "./app.js";
import connectDatabase from "./config/db.js";
import { validateEnvironment } from "./config/env.js";

dotenv.config();

const startServer = async () => {
  let port;
  try {
    ({ port } = validateEnvironment());
  } catch (error) {
    console.error(`Application startup failed: ${error.message}`);
    process.exit(1);
  }

  try {
    await connectDatabase();

    app.listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Application startup failed.");
    process.exit(1);
  }
};

startServer();

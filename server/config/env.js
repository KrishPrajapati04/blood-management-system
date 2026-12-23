export const validateEnvironment = (env = process.env) => {
  for (const name of ["MONGO_URI", "JWT_SECRET"]) {
    if (!env[name]?.trim()) {
      throw new Error(`${name} must be configured`);
    }
  }

  if (env.NODE_ENV && !["development", "production", "test"].includes(env.NODE_ENV)) {
    throw new Error("NODE_ENV must be development, production, or test");
  }

  const port = env.PORT ?? "5000";
  if (!/^[0-9]+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  if (env.CLIENT_URL) {
    try {
      const url = new URL(env.CLIENT_URL);
      if (!["http:", "https:"].includes(url.protocol) || url.origin !== env.CLIENT_URL) {
        throw new Error("Invalid origin");
      }
    } catch {
      throw new Error("CLIENT_URL must be a valid HTTP(S) origin");
    }
  } else if (env.NODE_ENV === "production") {
    throw new Error("CLIENT_URL must be configured in production");
  }

  return { port: Number(port) };
};

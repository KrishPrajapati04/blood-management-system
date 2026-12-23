import jwt from "jsonwebtoken";

const generateAccessToken = (userId) => {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    {},
    jwtSecret,
    {
      subject: userId.toString(),
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "1h",
      issuer: "blood-management-api",
      audience: "blood-management-client",
      algorithm: "HS256",
    }
  );
};

export default generateAccessToken;
import express from "express";

import {
  registerUser,
  loginUser,
  getCurrentUser,
} from "../controllers/authController.js";

import { validateRequest } from "../middleware/validateRequest.js";

import {
  registerSchema,
  loginSchema,
} from "../validators/authValidator.js";

import { protect } from "../middleware/authMiddleware.js";
import { authRateLimiter } from "../middleware/authRateLimiter.js";

const router = express.Router();

router.get(
  "/me",
  protect,
  getCurrentUser
);

router.post(
  "/login",
  authRateLimiter,
  validateRequest(loginSchema),
  loginUser
);

router.post(
  "/register",
  authRateLimiter,
  validateRequest(registerSchema),
  registerUser
);

export default router;

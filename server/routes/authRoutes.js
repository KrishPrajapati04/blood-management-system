import express from "express";

import {
  registerUser,
  loginUser,
} from "../controllers/authController.js";
import { validateRequest } from "../middleware/validateRequest.js";
import {
  registerSchema,
  loginSchema,
} from "../validators/authValidator.js";

const router = express.Router();

router.post(
  "/login",
  validateRequest(loginSchema),
  loginUser
);

router.post(
  "/register",
  validateRequest(registerSchema),
  registerUser
);

export default router;
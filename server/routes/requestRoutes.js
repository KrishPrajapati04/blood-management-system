import express from "express";

import { createBloodRequest } from "../controllers/requestController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/adminMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";

import { createBloodRequestSchema } from "../validators/requestValidator.js";

const router = express.Router();

router.post(
  "/",
  protect,
  authorizeRoles("user"),
  validateRequest(createBloodRequestSchema),
  createBloodRequest
);

export default router;
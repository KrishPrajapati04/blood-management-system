import express from "express";

import {
  createBloodRequest,
  getAllBloodRequests,
  getMyBloodRequests,
} from "../controllers/requestController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/adminMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";

import {
  adminBloodRequestsQuerySchema,
  createBloodRequestSchema,
  myBloodRequestsQuerySchema,
} from "../validators/requestValidator.js";

import { validateQuery } from "../middleware/validateQuery.js";

const router = express.Router();

router.get(
  "/my",
  protect,
  authorizeRoles("user"),
  validateQuery(myBloodRequestsQuerySchema),
  getMyBloodRequests
);

router.get(
  "/",
  protect,
  authorizeRoles("admin"),
  validateQuery(adminBloodRequestsQuerySchema),
  getAllBloodRequests
);

router.post(
  "/",
  protect,
  authorizeRoles("user"),
  validateRequest(createBloodRequestSchema),
  createBloodRequest
);  

export default router;
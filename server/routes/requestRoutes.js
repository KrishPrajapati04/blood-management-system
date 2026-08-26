import express from "express";

import {
  approveBloodRequest,
  cancelBloodRequest,
  createBloodRequest,
  fulfillBloodRequest,
  getAllBloodRequests,
  getMyBloodRequests,
  rejectBloodRequest, 
} from "../controllers/requestController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/adminMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";

import {
  adminBloodRequestsQuerySchema,
  approveBloodRequestSchema,
  cancelBloodRequestSchema,
  createBloodRequestSchema,
  fulfillBloodRequestSchema,
  myBloodRequestsQuerySchema,
  rejectBloodRequestSchema,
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

router.patch(
  "/:requestId/approve",
  protect,
  authorizeRoles("admin"),
  validateRequest(approveBloodRequestSchema),
  approveBloodRequest
);

router.patch(
  "/:requestId/reject",
  protect,
  authorizeRoles("admin"),
  validateRequest(rejectBloodRequestSchema),
  rejectBloodRequest
);

router.patch(
  "/:requestId/fulfill",
  protect,
  authorizeRoles("admin"),
  validateRequest(fulfillBloodRequestSchema),
  fulfillBloodRequest
);

router.patch(
  "/:requestId/cancel",
  protect,
  authorizeRoles("user"),
  validateRequest(cancelBloodRequestSchema),
  cancelBloodRequest
);

router.post(
  "/",
  protect,
  authorizeRoles("user"),
  validateRequest(createBloodRequestSchema),
  createBloodRequest
);  


export default router;
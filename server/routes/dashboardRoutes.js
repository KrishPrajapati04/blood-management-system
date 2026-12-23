import express from "express";

import { getDashboardSummary } from "../controllers/dashboardController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/adminMiddleware.js";

const router = express.Router();

router.get(
  "/summary",
  protect,
  authorizeRoles("admin"),
  getDashboardSummary
);

export default router;

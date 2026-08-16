import express from "express";

import {
  getAllBloodStock,
  restockBloodStock,
  updateMinimumUnits,
} from "../controllers/stockController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/adminMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import {
   restockSchema,
  updateMinimumUnitsSchema,
 } from "../validators/stockValidator.js";


const router = express.Router();

router.get(
  "/",
  protect,
  getAllBloodStock
);

router.patch(
  "/:bloodGroup/restock",
  protect,
  authorizeRoles("admin"),
  validateRequest(restockSchema),
  restockBloodStock
);

router.patch(
  "/:bloodGroup/minimum-units",
  protect,
  authorizeRoles("admin"),
  validateRequest(updateMinimumUnitsSchema),
  updateMinimumUnits
);

export default router;
import express from "express";

import {
  getAllBloodStock,
  getStockMovements,
  restockBloodStock,
  updateMinimumUnits,
} from "../controllers/stockController.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/adminMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import {
   restockSchema,
   stockMovementQuerySchema,
  updateMinimumUnitsSchema,
 } from "../validators/stockValidator.js";


const router = express.Router();

router.get(
  "/",
  protect,
  authorizeRoles("admin"),
  getAllBloodStock
);
router.get(
  "/movements",
  protect,
  authorizeRoles("admin"),
  validateQuery(stockMovementQuerySchema),
  getStockMovements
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
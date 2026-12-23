import express from "express";

import {
  getUsers,
  updateMyProfile,
  updateUserStatus,
} from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/adminMiddleware.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { validateRequest } from "../middleware/validateRequest.js";
import {
  profileUpdateSchema,
  updateUserStatusSchema,
  userListQuerySchema,
} from "../validators/userValidator.js";

const router = express.Router();

router.patch(
  "/me",
  protect,
  validateRequest(profileUpdateSchema),
  updateMyProfile
);

router.get(
  "/",
  protect,
  authorizeRoles("admin"),
  validateQuery(userListQuerySchema),
  getUsers
);

router.patch(
  "/:userId/status",
  protect,
  authorizeRoles("admin"),
  validateRequest(updateUserStatusSchema),
  updateUserStatus
);

export default router;

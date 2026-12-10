import express from "express";

import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../controllers/notificationController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { notificationQuerySchema } from "../validators/notificationValidator.js";

const router = express.Router();

router.get(
  "/",
  protect,
  validateQuery(notificationQuerySchema),
  getNotifications
);

router.get(
  "/unread-count",
  protect,
  getUnreadNotificationCount
);

router.patch(
  "/read-all",
  protect,
  markAllNotificationsAsRead
);

router.patch(
  "/:notificationId/read",
  protect,
  markNotificationAsRead
);

export default router;

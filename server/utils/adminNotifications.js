import Notification from "../models/Notification.js";
import User from "../models/User.js";

const stockStatus = stock =>
  stock.units === 0
    ? "OUT"
    : stock.units <= stock.minimumUnits
      ? "LOW"
      : "AVAILABLE";

export const createAdminNotifications = async ({
  type,
  title,
  message,
  relatedRequest = null,
  session,
}) => {
  const query = User.find({
    role: "admin",
    isActive: true,
  }).select("_id");

  if (session) query.session(session);

  const admins = await query;

  if (!admins.length) return [];

  const notifications = admins.map(admin => ({
    recipient: admin._id,
    type,
    title,
    message,
    relatedRequest,
  }));

  return Notification.create(
    notifications,
    session ? { session } : {}
  );
};

export const createStockShortageNotifications = async (
  previousStock,
  currentStock,
  session
) => {
  if (!previousStock || !currentStock) return [];

  const previousStatus = stockStatus(previousStock);
  const currentStatus = stockStatus(currentStock);

  if (
    previousStatus === currentStatus ||
    currentStatus === "AVAILABLE"
  ) {
    return [];
  }

  const outOfStock = currentStatus === "OUT";

  return createAdminNotifications({
    type: outOfStock ? "STOCK_OUT" : "STOCK_LOW",
    title: outOfStock
      ? "Out of Stock Alert"
      : "Low Stock Alert",
    message: outOfStock
      ? `${currentStock.bloodGroup} blood is out of stock.`
      : `${currentStock.bloodGroup} blood is low at ${currentStock.units} units (minimum ${currentStock.minimumUnits}).`,
    session,
  });
};

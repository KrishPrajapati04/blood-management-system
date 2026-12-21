import api from "./api";

export async function getNotifications({ page = 1, isRead, signal } = {}) {
  const response = await api.get("/notifications", {
    params: { page, limit: 10, ...(isRead === undefined ? {} : { isRead }) }, signal,
  });
  return response.data.data;
}

export async function getUnreadCount() {
  const response = await api.get("/notifications/unread-count");
  return response.data.data.unreadCount;
}

export async function markNotificationRead(id) {
  const response = await api.patch(`/notifications/${encodeURIComponent(id)}/read`, {});
  return response.data.data.notification;
}

export async function markAllNotificationsRead() {
  const response = await api.patch("/notifications/read-all", {});
  return response.data.data.updatedCount;
}

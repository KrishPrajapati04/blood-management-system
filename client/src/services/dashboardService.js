import api from "./api";

export async function getAdminSummary({ signal } = {}) {
  const response = await api.get("/dashboard/summary", { signal });
  return response.data.data;
}

export async function getRecentPendingRequests({ signal } = {}) {
  const response = await api.get("/requests", {
    params: { status: "PENDING", page: 1, limit: 5 },
    signal,
  });
  return response.data.data.requests;
}

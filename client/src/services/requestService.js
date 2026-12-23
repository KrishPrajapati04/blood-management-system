import api from "./api";

export async function getMyRequests({ page = 1, limit = 5, status, signal } = {}) {
  const response = await api.get("/requests/my", {
    params: { page, limit, ...(status ? { status } : {}) },
    signal,
  });
  return response.data.data;
}

export async function createBloodRequest(details) {
  const response = await api.post("/requests", details);
  return response.data.data.request;
}

export async function cancelBloodRequest(id) {
  const response = await api.patch(`/requests/${encodeURIComponent(id)}/cancel`, {});
  return response.data.data.request;
}

export async function getAdminRequests({ page = 1, status, urgency, bloodGroup, signal } = {}) {
  const response = await api.get("/requests", {
    params: { page, limit: 10, ...(status ? { status } : {}), ...(urgency ? { urgency } : {}), ...(bloodGroup ? { bloodGroup } : {}) },
    signal,
  });
  return response.data.data;
}

export async function approveBloodRequest(id) {
  const response = await api.patch(`/requests/${encodeURIComponent(id)}/approve`, {});
  return response.data.data.request;
}

export async function rejectBloodRequest(id, adminNote) {
  const response = await api.patch(`/requests/${encodeURIComponent(id)}/reject`, { adminNote });
  return response.data.data.request;
}

export async function fulfillBloodRequest(id) {
  const response = await api.patch(`/requests/${encodeURIComponent(id)}/fulfill`, {});
  return response.data.data;
}

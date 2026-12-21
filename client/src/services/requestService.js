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

import api from "./api";

export async function getAdminUsers({ page = 1, role, isActive, search, signal } = {}) {
  const response = await api.get("/users", {
    params: { page, limit: 10, ...(role ? { role } : {}), ...(isActive === undefined || isActive === "" ? {} : { isActive }), ...(search ? { search } : {}) },
    signal,
  });
  return response.data.data;
}

export async function updateAccountStatus(id, isActive) {
  const response = await api.patch(`/users/${encodeURIComponent(id)}/status`, { isActive });
  return response.data.data.user;
}

import api from "./api";

export async function updateProfile(details) {
  const response = await api.patch("/users/me", details);
  return response.data.data.user;
}

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { AuthContext } from "./useAuth";
import { getCurrentUser, login as requestLogin } from "../services/authService";
import api from "../services/api";

const guest = { user: null, status: "guest" };
const loading = { user: null, status: "loading" };
const storedToken = () => localStorage.getItem("token");
const validRole = user => ["user", "admin"].includes(user?.role);

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(() => storedToken() ? loading : guest);
  const [revision, setRevision] = useState(0);

  function logout() {
    localStorage.removeItem("token");
    setSession(guest);
  }

  function retry() {
    setSession(loading);
    setRevision(value => value + 1);
  }

  useEffect(() => {
    const token = storedToken();
    let active = true;
    if (token) {
      getCurrentUser().then(user => {
        if (!active || token !== storedToken()) return;
        setSession(validRole(user) ? { user, status: "ready" } : { user: null, status: "denied" });
      }).catch(error => {
        if (!active || token !== storedToken()) return;
        const status = error.response?.status;
        if (status === 401) logout();
        else setSession({ user: null, status: status === 403 ? "denied" : "unavailable" });
      });
    }
    const interceptor = api.interceptors.response.use(undefined, error => {
      const current = storedToken();
      if (current && error.config?.headers?.Authorization === `Bearer ${current}`) {
        if (error.response?.status === 401) logout();
        if (error.response?.status === 403 && error.config.url !== "/auth/me") {
          toast.error("You do not have permission to perform this action.");
        }
      }
      return Promise.reject(error);
    });
    function sync(event) {
      if (event.key !== "token" && event.key !== null) return;
      if (storedToken()) retry();
      else setSession(guest);
    }
    window.addEventListener("storage", sync);
    return () => {
      active = false;
      window.removeEventListener("storage", sync);
      api.interceptors.response.eject(interceptor);
    };
  }, [revision]);

  async function login(credentials) {
    const result = await requestLogin(credentials);
    const { user, accessToken } = result?.data || {};
    if (!result?.success || !validRole(user) || typeof accessToken !== "string" || !accessToken) {
      throw new Error("Unexpected login response");
    }
    localStorage.setItem("token", accessToken);
    setSession({ user, status: "ready" });
    return user;
  }

  function updateUser(updated) {
    setSession(current => current.status === "ready" && current.user.id === updated.id
      ? { ...current, user: { ...current.user, ...updated, role: current.user.role } }
      : current);
  }

  return <AuthContext.Provider value={{ ...session, login, logout, retry, updateUser }}>{children}</AuthContext.Provider>;
}

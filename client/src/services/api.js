import axios from "axios";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const configuredUrl = configuredApiUrl || "http://localhost:5000/api/v1";
const normalizedUrl = configuredUrl.replace(/\/+$/, "");
const apiBaseUrl = /\/api\/v1$/i.test(normalizedUrl)
  ? normalizedUrl
  : `${normalizedUrl}/api/v1`;
const trustedApiOrigin = new URL(apiBaseUrl).origin;

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const requestBaseUrl = config.baseURL || apiBaseUrl;
    const requestUrl = new URL(config.url || "", requestBaseUrl);
    const tokenValue = localStorage.getItem("token");
    const token = typeof tokenValue === "string" ? tokenValue.trim() : "";
    const isTrustedApi = requestUrl.origin === trustedApiOrigin;
    const isValidToken = token && !["undefined", "null"].includes(token);

    if (isTrustedApi && isValidToken) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;

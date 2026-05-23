import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API_BASE = `${BACKEND_URL}/api`;

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("bizdesk_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const bizId = localStorage.getItem("bizdesk_business_id");
  if (bizId && !config.params?.business_id && config.method !== "post" && config.url?.includes("/auth") === false) {
    // We attach business_id as query param where needed at call-site
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/signup" && path !== "/profile" && !path.startsWith("/auth")) {
        localStorage.removeItem("bizdesk_token");
        localStorage.removeItem("bizdesk_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

export default api;

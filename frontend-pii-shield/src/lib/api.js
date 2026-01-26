import axios from "axios";

// Use environment variable for API URL, fallback to localhost for development
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000/api";

// Debug: Log API URL (remove in production if needed)
console.log("API Base URL:", API_BASE_URL);
console.log("Environment variable:", import.meta.env.VITE_API_BASE_URL);

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

/* =========================
   REQUEST INTERCEPTOR
   Attach JWT automatically
   ========================= */
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Add client timestamp (user's local time converted to UTC ISO string)
    config.headers = config.headers || {};
    config.headers["X-Client-Timestamp"] = new Date().toISOString();
    return config;
  },
  (error) => Promise.reject(error)
);

/* =========================
   RESPONSE INTERCEPTOR
   Handle auth errors globally
   ========================= */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Auto logout on invalid/expired token
    if (error?.response?.status === 401) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("user_role");

      // Avoid infinite redirect loops
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

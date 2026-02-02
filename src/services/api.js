import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL || "https://dev_api.replyway.com/api/v1",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "Custom-Origin": "https://dev.replyway.com",
  },
  // CORS configuration
  withCredentials: false,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle common errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Log detailed error information for debugging
    if (error.response) {
      // Response error occurred
    } else if (error.request) {
      // Request error occurred
    } else {
      // Error occurred
    }

    if (error.response?.status === 401) {
      // Avoid global redirect for unauthenticated auth flows (OTP, signup, etc.)
      const url = error.config?.url || "";
      const unauthRoutes = [
        "/auth/login",
        "/auth/signup",
        "/auth/verifyOtp",
        "/auth/forgotPassword",
        "/auth/resetPassword",
        "/auth/resendOtp",
        "/auth/resendVerificationEmail",
      ];

      const isUnauthRoute = unauthRoutes.some((route) => url.includes(route));
      const hasToken = !!localStorage.getItem("token");

      // Only force logout + redirect when we actually have a session token
      // and the failing request is not an unauthenticated auth route.
      if (hasToken && !isUnauthRoute) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;

import api from "./api";
import { handleApiError } from "./apiUtils";
import { extractAndStorePermissions } from "../utils/permissionUtils";

// Authentication Service - Focused on Login and Signup
export const authService = {
  // Login API
  login: async (credentials) => {
    try {
      const response = await api.post("/auth/login", credentials);
      return response.data;
    } catch (error) {
      throw error; // Let the calling component handle the error
    }
  },

  // Signup API
  signup: async (userData) => {
    try {
      const response = await api.post("/auth/signup", userData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Forgot Password API - sends OTP to email
  forgotPassword: async (email) => {
    try {
      const response = await api.post("/auth/forgotPassword", { email });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Verify OTP API - verifies OTP with email and OTP code
  verifyOtp: async (email, otp, type = "verify") => {
    try {
      const response = await api.post("/auth/verifyOtp", { email, otp, type });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  resetPassword: async (email, newPassword, confirmPassword) => {
    try {
      const response = await api.post("/auth/resetPassword", {
        email,
        newPassword,
        confirmPassword,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Change Password API - changes password with email, current password, and new password
  changePassword: async (
    email,
    currentPassword,
    newPassword,
    confirmPassword
  ) => {
    try {
      const response = await api.post("/auth/changePassword", {
        email,
        currentPassword,
        newPassword,
        confirmPassword,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Resend OTP API
  resendOtp: async (email) => {
    try {
      const response = await api.post("/auth/resendOtp", { email });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Resend Verification Email API
  resendVerificationEmail: async (email) => {
    try {
      const response = await api.post("/auth/resendVerificationEmail", {
        email,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Logout API - expects email in request body
  logout: async (email) => {
    try {
      const response = await api.post("/auth/logout", { email });
      // Clear local storage and session storage
      localStorage.clear();
      sessionStorage.clear();
      return response.data;
    } catch (error) {
      // Even if API fails, clear local storage and session storage
      localStorage.clear();
      sessionStorage.clear();
      throw error;
    }
  },

  // Extract token from current URL (supports both hash and search params)
  extractTokenFromUrl: () => {
    try {
      // Support HashRouter (/#/?token=...) and BrowserRouter (?token=...)
      const searchFromHash = new URLSearchParams(
        (window.location.hash || "").split("?")[1] || ""
      );
      const searchFromLocation = new URLSearchParams(window.location.search);

      return (
        searchFromHash.get("token") || searchFromLocation.get("token") || null
      );
    } catch (e) {
      return null;
    }
  },

  // Basic JWT structure check
  isLikelyJWT: (token) => {
    if (!token || typeof token !== "string") return false;
    const parts = token.split(".");
    return parts.length === 3 && parts.every((p) => p.length > 0);
  },

  // Decode JWT payload safely (no signature verification here)
  decodeJwtPayload: (token) => {
    try {
      const payloadBase64 = token.split(".")[1];
      const normalized = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
      const json = atob(normalized);
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  },

  // Authenticate locally with a provided token (no API call)
  authenticateWithToken: (token) => {
    if (!token) return { success: false };

    let userData = null;
    if (authService.isLikelyJWT(token)) {
      const payload = authService.decodeJwtPayload(token);
      if (payload) {
        // Optional exp validation if present
        if (payload.exp && Date.now() / 1000 > payload.exp) {
          return { success: false, error: "Token expired" };
        }

        // Derive minimal user data from payload if available
        userData = {
          _id: payload.sub || payload.userId || payload._id || null,
          email: payload.email || null,
          firstName: payload.firstName || payload.given_name || "",
          lastName: payload.lastName || payload.family_name || "",
          role: payload.role || null,
        };
      }
    }

    // Fallback: if not JWT or cannot decode, still store token so APIs can use it
    authService.storeAuthData(token, userData || {});
    return { success: true, user: userData || {} };
  },

  // Helper method to extract token from response
  extractToken: (response) => {
    return (
      response?.token ||
      response?.accessToken ||
      response?.data?.token ||
      response?.data?.accessToken
    );
  },

  // Helper method to extract user data from response
  extractUserData: (response) => {
    // Normalize various possible shapes into a consistent { _id, email, firstName, lastName, role }
    const root = response?.data ?? response ?? {};
    const rawUser = root.user ?? root.data?.user ?? root;

    const id =
      rawUser?._id ||
      rawUser?.id ||
      root?._id ||
      root?.id ||
      rawUser?.userId ||
      root?.userId ||
      null;

    const email = rawUser?.email || root?.email || null;
    const firstName = rawUser?.firstName || rawUser?.userInfo?.firstName || "";
    const lastName = rawUser?.lastName || rawUser?.userInfo?.lastName || "";

    // Extract role from roleId.type (if available) or fallback to role field
    const roleId = rawUser?.roleId || root?.roleId || {};
    const role =
      roleId?.type || roleId?.name || rawUser?.role || root?.role || null;

    const userData = { _id: id, email, firstName, lastName, role, roleId };

    // Extract and store permissions using utility function
    extractAndStorePermissions(response);

    return userData;
  },

  // Helper method to store auth data
  storeAuthData: (token, userData) => {
    if (!token) return;
    // Ensure we don't persist obviously broken user objects
    const safeUser =
      userData && (userData._id || userData.id)
        ? userData
        : { _id: null, email: userData?.email || null };

    // Ensure roleId with permissions is stored if available
    if (userData?.roleId) {
      safeUser.roleId = userData.roleId;
      // Also extract and store permissions immediately
      const permissions = userData.roleId?.permissions || [];
      if (Array.isArray(permissions) && permissions.length > 0) {
        localStorage.setItem("menu_permissions", JSON.stringify(permissions));
      }
    }

    
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(safeUser));
  },

  // Helper method to clear auth data
  clearAuthData: () => {
    localStorage.clear();
    sessionStorage.clear();
  },

  // Helper method to check if user is authenticated
  isAuthenticated: () => {
    return !!localStorage.getItem("token");
  },

  // Helper method to get current user
  getCurrentUser: () => {
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
  },

  // Fetch and normalize user data from user API (for token authentication)
  // This ensures we get the complete user data including roleId.type
  fetchUserDataFromAPI: async (userId) => {
    try {
      const { userService } = await import("./userService");
      const { extractAndStorePermissions } = await import(
        "../utils/permissionUtils"
      );
      const response = await userService.getUserDashboardData(userId);

      if (response?.success && response?.data) {
        const { user: userData, userInfo } = response.data;

        // Extract role from roleId.type (as shown in API response)
        const roleId = userData?.roleId || userInfo?.roleId || {};
        const role = roleId?.type || roleId?.name || userData?.role || null;

        // Extract and store permissions using utility function
        extractAndStorePermissions(response);

        // Normalize user data to match the format used by extractUserData
        const normalizedUser = {
          _id: userData?._id || userData?.id || userId,
          id: userData?._id || userData?.id || userId,
          email: userData?.email || userInfo?.email || null,
          firstName: userInfo?.firstName || userData?.firstName || "",
          lastName: userInfo?.lastName || userData?.lastName || "",
          role: role, // Map roleId.type to role field
          roleId: roleId, // Keep full roleId object for reference
          userInfo: userInfo || userData?.userInfo || {},
        };

        return { success: true, user: normalizedUser };
      }

      return { success: false, error: "Invalid response from user API" };
    } catch (error) {
      console.error("Failed to fetch user data from API:", error);
      return {
        success: false,
        error: error.message || "Failed to fetch user data",
      };
    }
  },
};

export default authService;

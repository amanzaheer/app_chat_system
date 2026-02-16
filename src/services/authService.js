import api from "./api";
import { handleApiError } from "./apiUtils";
import { extractAndStorePermissions } from "../utils/permissionUtils";

export const authService = {
  login: async (credentials) => {
    try {
      const response = await api.post("/auth/login", credentials);
      return response.data;
    } catch (error) {
      throw error; 
    }
  },

  signup: async (userData) => {
    try {
      const response = await api.post("/auth/signup", userData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  forgotPassword: async (email) => {
    try {
      const response = await api.post("/auth/forgotPassword", { email });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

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

  logout: async (email) => {
    try {
      const response = await api.post("/auth/logout", { email });
      localStorage.clear();
      sessionStorage.clear();
      return response.data;
    } catch (error) {
      localStorage.clear();
      sessionStorage.clear();
      throw error;
    }
  },

  extractTokenFromUrl: () => {
    try {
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

  isLikelyJWT: (token) => {
    if (!token || typeof token !== "string") return false;
    const parts = token.split(".");
    return parts.length === 3 && parts.every((p) => p.length > 0);
  },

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

  authenticateWithToken: (token) => {
    if (!token) return { success: false };

    let userData = null;
    if (authService.isLikelyJWT(token)) {
      const payload = authService.decodeJwtPayload(token);
      if (payload) {
        if (payload.exp && Date.now() / 1000 > payload.exp) {
          return { success: false, error: "Token expired" };
        }

        userData = {
          _id: payload.sub || payload.userId || payload._id || null,
          email: payload.email || null,
          firstName: payload.firstName || payload.given_name || "",
          lastName: payload.lastName || payload.family_name || "",
          role: payload.role || null,
        };
      }
    }

    authService.storeAuthData(token, userData || {});
    return { success: true, user: userData || {} };
  },

  extractToken: (response) => {
    return (
      response?.token ||
      response?.accessToken ||
      response?.data?.token ||
      response?.data?.accessToken
    );
  },

  extractUserData: (response) => {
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

    const roleId = rawUser?.roleId || root?.roleId || {};
    const role =
      roleId?.type || roleId?.name || rawUser?.role || root?.role || null;

    const userData = { _id: id, email, firstName, lastName, role, roleId };

    extractAndStorePermissions(response);

    return userData;
  },

  storeAuthData: (token, userData) => {
    if (!token) return;
    const safeUser =
      userData && (userData._id || userData.id)
        ? userData
        : { _id: null, email: userData?.email || null };

    if (userData?.roleId) {
      safeUser.roleId = userData.roleId;
      const permissions = userData.roleId?.permissions || [];
      if (Array.isArray(permissions) && permissions.length > 0) {
        localStorage.setItem("menu_permissions", JSON.stringify(permissions));
      }
    }

    
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(safeUser));
  },

  clearAuthData: () => {
    localStorage.clear();
    sessionStorage.clear();
  },

  isAuthenticated: () => {
    return !!localStorage.getItem("token");
  },

  getCurrentUser: () => {
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
  },

  fetchUserDataFromAPI: async (userId) => {
    try {
      const { userService } = await import("./userService");
      const { extractAndStorePermissions } = await import(
        "../utils/permissionUtils"
      );
      const response = await userService.getUserDashboardData(userId);

      if (response?.success && response?.data) {
        const { user: userData, userInfo } = response.data;

        const roleId = userData?.roleId || userInfo?.roleId || {};
        const role = roleId?.type || roleId?.name || userData?.role || null;

        extractAndStorePermissions(response);

        const normalizedUser = {
          _id: userData?._id || userData?.id || userId,
          id: userData?._id || userData?.id || userId,
          email: userData?.email || userInfo?.email || null,
          firstName: userInfo?.firstName || userData?.firstName || "",
          lastName: userInfo?.lastName || userData?.lastName || "",
          role: role, 
          roleId: roleId, 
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

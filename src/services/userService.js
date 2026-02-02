import api from "./api";

// User Service - Handle all user API operations
export const userService = {
  // Get all users with pagination and search
  getAllUsers: async (params = {}) => {
    try {
      const { page, limit, search } = params;
      const queryParams = {};
      if (page) queryParams.page = page;
      if (limit) queryParams.limit = limit;
      if (search) queryParams.search = search;

      const response = await api.get("/userInfo/getUserInfo", {
        params: queryParams,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Search users by query (server-side search)
  searchUsers: async (query) => {
    try {
      const response = await api.get("/userInfo/getUserInfo", {
        params: { search: query },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get user by ID
  getUserById: async (id) => {
    try {
      const response = await api.get(`/userInfo/byId/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Add new user
  addUser: async (userData) => {
    try {
      const response = await api.post("/user/addUser", userData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update user
  updateUser: async (id, userData) => {
    try {
      const response = await api.put(`/userInfo/${id}`, userData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete user
  deleteUser: async (id) => {
    try {
      const response = await api.delete(`/userInfo/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Reset user password
  resetPassword: async (userId, passwordData) => {
    try {
      const response = await api.put(
        `/userInfo/password/reset/${userId}`,
        passwordData
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Assign role to user
  assignRole: async (userId, roleId) => {
    try {
      const response = await api.put("/userInfo/assign/role", {
        userId,
        roleId,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get user dashboard data with projects and tasks
  getUserDashboardData: async (userId) => {
    try {
      // Token is automatically added via axios interceptor in api.js
      const response = await api.get(`/user/dashboard/user`);
      if (
        response?.data?.status === 400 ||
        response?.data?.statusCode === 400
      ) {
        // Preserve theme settings
        const preservedTheme = localStorage.getItem("theme");
        const preservedThemeStorage = localStorage.getItem("theme-storage");
        const preservedViteUiTheme = localStorage.getItem("vite-ui-theme");

        // Cleanup socket connection if available
        try {
          const globalSocketManager = (await import("./globalSocketManager"))
            .default;
          if (
            globalSocketManager &&
            typeof globalSocketManager.cleanup === "function"
          ) {
            globalSocketManager.cleanup();
          }
        } catch (socketError) {
          // Error during socket cleanup
        }

        // Clear all localStorage and sessionStorage
        localStorage.clear();
        sessionStorage.clear();

        // Restore theme settings
        if (preservedTheme !== null) {
          localStorage.setItem("theme", preservedTheme);
        }
        if (preservedThemeStorage !== null) {
          localStorage.setItem("theme-storage", preservedThemeStorage);
        }
        if (preservedViteUiTheme !== null) {
          localStorage.setItem("vite-ui-theme", preservedViteUiTheme);
        }

        // Redirect to login page
        window.location.href = "/login";
      }
      return response.data;
    } catch (error) {
      // Handle 400 status code - clear localStorage and logout user
      if (
        error.response?.status === 400 ||
        error.response?.statusCode === 400
      ) {
        // Preserve theme settings
        const preservedTheme = localStorage.getItem("theme");
        const preservedThemeStorage = localStorage.getItem("theme-storage");
        const preservedViteUiTheme = localStorage.getItem("vite-ui-theme");

        // Cleanup socket connection if available
        try {
          const globalSocketManager = (await import("./globalSocketManager"))
            .default;
          if (
            globalSocketManager &&
            typeof globalSocketManager.cleanup === "function"
          ) {
            globalSocketManager.cleanup();
          }
        } catch (socketError) {
          // Error during socket cleanup
        }

        // Clear all localStorage and sessionStorage
        localStorage.clear();
        sessionStorage.clear();

        // Restore theme settings
        if (preservedTheme !== null) {
          localStorage.setItem("theme", preservedTheme);
        }
        if (preservedThemeStorage !== null) {
          localStorage.setItem("theme-storage", preservedThemeStorage);
        }
        if (preservedViteUiTheme !== null) {
          localStorage.setItem("vite-ui-theme", preservedViteUiTheme);
        }

        // Redirect to login page
        window.location.href = "/login";
      }
      throw error;
    }
  },
};

export default userService;

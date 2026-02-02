import { userService } from "./userService";
import { extractAndStorePermissions } from "../utils/permissionUtils";

class PermissionRefreshServices {
  constructor() {
    this.intervalId = null;
    this.refreshInterval = 10 * 60 * 1000;
    this.isRunning = false;
    this.lastRefreshTime = null;
  }

  getCurrentUserId() {
    try {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        return user?._id || user?.id || null;
      }
    } catch (error) {
      console.error("Error getting user ID:", error);
    }
    return null;
  }

  isAuthenticated() {
    const token = localStorage.getItem("token");
    const userId = this.getCurrentUserId();
    return !!(token && userId);
  }

  async refreshPermissions() {
    if (!this.isAuthenticated()) {
      this.stop();
      return;
    }

    const userId = this.getCurrentUserId();
    if (!userId) {
      return;
    }

    try {
      const response = await userService.getUserDashboardData(userId);

      if (response?.success && response?.data) {
        extractAndStorePermissions(response);
        this.lastRefreshTime = new Date();

        if (process.env.NODE_ENV === "development") {
          // console.log(
          //   `✅ Permissions refreshed at ${this.lastRefreshTime.toLocaleTimeString()}`
          // );
        }
      }
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.warn("Permission refresh failed:", error);
      }
    }
  }

  start(intervalMinutes = 10) {
    if (this.isRunning) {
      return;
    }

    if (!this.isAuthenticated()) {
      return;
    }

    this.refreshInterval = intervalMinutes * 60 * 1000;
    this.refreshPermissions();

    this.intervalId = setInterval(() => {
      this.refreshPermissions();
    }, this.refreshInterval);

    this.isRunning = true;
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      refreshInterval: this.refreshInterval,
      lastRefreshTime: this.lastRefreshTime,
    };
  }
}

const permissionRefreshServices = new PermissionRefreshServices();
export default permissionRefreshServices;

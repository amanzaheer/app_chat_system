import api from "./api";

export const notificationService = {
  // Get all notifications
  getNotifications: async (search = "") => {
    try {
      const params = {};
      if (search && search.trim()) {
        params.search = search.trim();
      }
      const response = await api.get("/notification/getNotifications", {
        params,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update notification (mark as read/unread)
  updateNotification: async (notificationId, isRead = true) => {
    try {
      const response = await api.put(
        `/notification/${notificationId}?isRead=${isRead}`
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete notification
  deleteNotification: async (notificationId) => {
    try {
      const response = await api.delete(`/notification/${notificationId}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Mark all notifications as read
  markAllAsRead: async () => {
    try {
      const response = await api.put("/notification/mark/AllAsRead");
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

export default notificationService;

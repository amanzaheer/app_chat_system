import api from "./api";
import { authService } from "./index";

// Merchant Service - Handle all merchant API operations
export const merchantService = {
  // Get all merchants
  getAllMerchants: async (searchQuery = null) => {
    try {
      const params =
        searchQuery && searchQuery.trim() ? { search: searchQuery.trim() } : {};
      const response = await api.get("/merchant/getAll", { params });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Approve merchant
  approveMerchant: async (merchantId) => {
    try {
      const response = await api.get(
        `/merchant/approve-merchant?merchantId=${merchantId}`
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get token and domain for integrations
  getTokenAndDomain: async (userId) => {
    try {
      const currentUser = authService.getCurrentUser();
      const loggedInUserId = currentUser?._id || currentUser?.id;

      if (!loggedInUserId) {
        throw new Error("User not authenticated");
      }

      const response = await api.get(
        `/merchant/get-token/domain/${loggedInUserId}`,
        {
          headers: {
            "Custom-Origin": "https://dev.replyway.com/",
          },
        }
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get aggregated merchant and user counts for dashboard
  getMerchantUserCount: async (userId) => {
    try {
      const response = await api.get("/merchant/getMerchant/user/count", {
        params: { userId },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

export default merchantService;

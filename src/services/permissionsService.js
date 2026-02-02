import api from "./api";

// Permissions Service - Handle all permissions API operations
export const permissionsService = {
  // Get all permissions with pagination and search
  getAllPermissions: async (params = {}) => {
    try {
      const { page = 1, limit = 10, search = "" } = params;
      const queryParams = {};

      if (page) queryParams.page = page;
      if (limit) queryParams.limit = limit;
      if (search) queryParams.search = search;

      const response = await api.get("/permission/getAll", {
        params: queryParams,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new permission
  createPermission: async (permissionData) => {
    try {
      const response = await api.post("/permission/create", permissionData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update existing permission
  updatePermission: async (id, permissionData) => {
    try {
      const response = await api.put(
        `/permission/update/${id}`,
        permissionData
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Add sub-permission to existing permission
  addSubPermission: async (permissionId, subPermissionData) => {
    try {
      const response = await api.post(
        `/permission/subPermission/add/${permissionId}`,
        {
          subPermission: subPermissionData,
        }
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Remove sub-permission from existing permission
  removeSubPermission: async (permissionId, subPermissionKey) => {
    try {
      const response = await api.delete(
        `/permission/subPermission/remove/${permissionId}/${subPermissionKey}`
      );
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete permission
  deletePermission: async (id) => {
    try {
      const response = await api.delete(`/permission/delete/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

export default permissionsService;
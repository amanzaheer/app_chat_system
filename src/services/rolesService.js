import api from "./api";

// Roles Service - Handle all roles API operations
export const rolesService = {
  // Get all roles with pagination and search
  getAllRoles: async (params = {}) => {
    try {
      const { page = 1, limit = 10, search = "" } = params;
      const queryParams = {};

      if (page) queryParams.page = page;
      if (limit) queryParams.limit = limit;
      if (search) queryParams.search = search;

      const response = await api.get("/role/getAll", { params: queryParams });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get role by ID
  getRoleById: async (id) => {
    try {
      const response = await api.get(`/role/getRole/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Add new role
  addRole: async (roleData) => {
    try {
      const response = await api.post("/role/create", roleData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update role
  updateRole: async (id, roleData) => {
    try {
      const response = await api.put(`/role/update/${id}`, roleData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete role
  deleteRole: async (id) => {
    try {
      const response = await api.delete(`/role/delete/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update role permissions
  updatePermissions: async (id, permissions) => {
    try {
      const response = await api.put(`/role/updatePermissions/${id}`, {
        permissions,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get current user's permissions
  getCurrentUserPermissions: async () => {
    try {
      const response = await api.get("/role/getPermission");
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

export default rolesService;

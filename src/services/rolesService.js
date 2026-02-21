import api from "./api";

export const rolesService = {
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

  getRoleById: async (id) => {
    try {
      const response = await api.get(`/role/getRole/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  addRole: async (roleData) => {
    try {
      const response = await api.post("/role/create", roleData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
  updateRole: async (id, roleData) => {
    try {
      const response = await api.put(`/role/update/${id}`, roleData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  deleteRole: async (id) => {
    try {
      const response = await api.delete(`/role/delete/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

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

import api from "./api";
export const departmentService = {
  getAll: async () => {
    try {
      const response = await api.get("/masters/getDepartment");
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/masters/getDepartment/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
  create: async (data) => {
    try {
      const response = await api.post("/masters/addDepartment", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  update: async (id, data) => {
    try {
      const response = await api.put(`/masters/updateDepartment/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/masters/getDepartment/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

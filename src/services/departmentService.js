import api from "./api";

export const departmentService = {
  // Get all departments
  getAll: async () => {
    try {
      const response = await api.get("/masters/getDepartment");
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get department by ID
  getById: async (id) => {
    try {
      const response = await api.get(`/masters/getDepartment/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new department
  create: async (data) => {
    try {
      const response = await api.post("/masters/addDepartment", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update department
  update: async (id, data) => {
    try {
      const response = await api.put(`/masters/updateDepartment/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete department
  delete: async (id) => {
    try {
      const response = await api.delete(`/masters/deleteDepartment/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

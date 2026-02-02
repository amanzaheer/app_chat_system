import api from "./api";

export const taskAssignmentService = {
  // Get all task assignments
  getAll: async (userId = null) => {
    try {
      const url = userId
        ? `/taskAssignment/getAll?userId=${userId}`
        : "/taskAssignment/getAll";
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get task assignment by ID
  getById: async (id) => {
    try {
      const response = await api.get(`/taskAssignment/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new task assignment
  create: async (data) => {
    try {
      const response = await api.post("/taskAssignment/add", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update task assignment
  update: async (id, data) => {
    try {
      const response = await api.put(`/taskAssignment/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete task assignment
  delete: async (id) => {
    try {
      const response = await api.delete(`/taskAssignment/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

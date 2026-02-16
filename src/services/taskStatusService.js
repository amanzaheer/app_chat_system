import api from "./api";

export const taskStatusService = {
  // Get all task statuses
  getAll: async () => {
    try {
      const response = await api.get("/taskStatus/getTaskStatuses");
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get task status by ID
  getById: async (id) => {
    try {
      const response = await api.get(`/taskStatus/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new task status
  create: async (data) => {
    try {
      const response = await api.post("/taskStatus/create", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update task status
  update: async (id, data) => {
    try {
      const response = await api.put(`/taskStatus/update/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete task status
  delete: async (id) => {
    try {
      const response = await api.delete(`/taskStatus/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};


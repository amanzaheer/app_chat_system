import api from "./api";

export const userTaskService = {
  // Get all user tasks
  getAll: async () => {
    try {
      const response = await api.get("/usersTask/getAll");
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get user task by ID
  getById: async (id) => {
    try {
      const response = await api.get(`/usersTask/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new user task
  create: async (data) => {
    try {
      const response = await api.post("/usersTask/add", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update user task
  update: async (id, data) => {
    try {
      const response = await api.put(`/usersTask/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete user task
  delete: async (id) => {
    try {
      const response = await api.delete(`/usersTask/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

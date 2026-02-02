import api from "./api";

export const taskService = {
  // Get all tasks
  getAll: async () => {
    try {
      const response = await api.get("/task/getTasks");
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get task by ID
  getById: async (id) => {
    try {
      const response = await api.get(`/task/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new task
  create: async (data) => {
    try {
      const response = await api.post("/task/create", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update task
  update: async (id, data) => {
    try {
      const response = await api.put(`/task/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete task
  delete: async (id) => {
    try {
      const response = await api.delete(`/task/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

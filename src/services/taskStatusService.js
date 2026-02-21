import api from "./api";

export const taskStatusService = {
  getAll: async () => {
    try {
      const response = await api.get("/taskStatus/getTaskStatuses");
      return response.data;
    } catch (error) {
      throw error;
    }
  },
  getById: async (id) => {
    try {
      const response = await api.get(`/taskStatus/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
  create: async (data) => {
    try {
      const response = await api.post("/taskStatus/create", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  update: async (id, data) => {
    try {
      const response = await api.put(`/taskStatus/update/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/taskStatus/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};


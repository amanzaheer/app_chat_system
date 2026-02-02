import api from "./api";

export const projectService = {
  // Get all projects
  getAll: async () => {
    try {
      const response = await api.get("/project/getProjects");
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get project by ID
  getById: async (id) => {
    try {
      const response = await api.get(`/project/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new project
  create: async (data) => {
    try {
      const response = await api.post("/project/addProject", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update project
  update: async (id, data) => {
    try {
      const response = await api.put(`/project/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete project
  delete: async (id) => {
    try {
      const response = await api.delete(`/project/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

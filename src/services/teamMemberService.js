import api from "./api";

export const teamMemberService = {
  // Get all team members
  getAll: async () => {
    try {
      const response = await api.get("/teamMember/getTeamMembers");
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get team member by ID
  getById: async (id) => {
    try {
      const response = await api.get(`/teamMember/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create new team member
  create: async (data) => {
    try {
      const response = await api.post("/teamMember/create", data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Update team member
  update: async (id, data) => {
    try {
      const response = await api.put(`/teamMember/${id}`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Delete team member
  delete: async (id) => {
    try {
      const response = await api.delete(`/teamMember/${id}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get team members by project ID (optional - for future use)
  getByProject: async (projectId) => {
    try {
      const response = await api.get(`/teamMember/project/${projectId}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get team members by user ID (optional - for future use)
  getByUser: async (userId) => {
    try {
      const response = await api.get(`/teamMember/user/${userId}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },
};

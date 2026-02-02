import api from "./api";

// Call Service - fetch call logs
export const callService = {
  getAllCalls: async () => {
    const res = await api.get("/call/allCalls");
    return res.data;
  },
};

export default callService;

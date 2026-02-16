import api from "./api";
export const callService = {
  getAllCalls: async () => {
    const res = await api.get("/call/allCalls");
    return res.data;
  },
};
export default callService;

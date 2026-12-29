import api from "./api";

export const getDashboardSummary = async () => {
  const response = await api.get("/dashboard/summary");
  return response.data;
};

export const getNationalTrends = async () => {
  const response = await api.get("/dashboard/national-trends");
  return response.data;
};

export const getTopDistricts = async () => {
  const response = await api.get("/dashboard/top-districts");
  return response.data;
};

export const getYieldRanking = async () => {
  const response = await api.get("/dashboard/yield-ranking");
  return response.data;
};
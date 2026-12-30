import api from "./api";

export const getStatisticsOverview = async (params = {}) => {
  const response = await api.get("/statistics", { params });
  return response.data;
};

export const getNationalStatistics = async (params = {}) => {
  const response = await api.get("/statistics/national", { params });
  return response.data;
};

export const getNationalStatisticBySeason = async (seasonId) => {
  const response = await api.get(
    `/statistics/national/${encodeURIComponent(seasonId)}`
  );
  return response.data;
};

export const getDistrictStatistics = async (params = {}) => {
  const response = await api.get("/statistics/districts", { params });
  return response.data;
};

export const getSeasons = async () => {
  const response = await api.get("/seasons");
  return response.data;
};

export const getSeasonById = async (seasonId) => {
  const response = await api.get(`/seasons/${encodeURIComponent(seasonId)}`);
  return response.data;
};

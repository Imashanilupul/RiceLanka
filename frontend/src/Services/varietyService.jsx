import api from "./api";

export const getVarieties = async (params = {}) => {
  const response = await api.get("/varieties", { params });
  return response.data;
};

export const getVarietyById = async (varietyId) => {
  const response = await api.get(`/varieties/${encodeURIComponent(varietyId)}`);
  return response.data;
};

export const getVarietyFilters = async () => {
  const response = await api.get("/varieties/filters");
  return response.data;
};

export const compareVarieties = async (varietyIds = []) => {
  const response = await api.get("/varieties/compare", {
    params: {
      variety_ids: Array.isArray(varietyIds)
        ? varietyIds.join(",")
        : varietyIds,
    },
  });
  return response.data;
};

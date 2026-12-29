import api from "./api";

export const getDistricts = async () => {
  const response = await api.get("/districts");
  return response.data;
};

export const getDistrictById = async (districtId) => {
  const response = await api.get(`/districts/${encodeURIComponent(districtId)}`);
  return response.data;
};

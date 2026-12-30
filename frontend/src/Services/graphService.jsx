import api from "./api";

export const getGraphOverview = async () => {
  const response = await api.get("/graph");
  return response.data;
};

export const getGraphClasses = async (params = {}) => {
  const response = await api.get("/graph/classes", { params });
  return response.data;
};

export const getGraphProperties = async (params = {}) => {
  const response = await api.get("/graph/properties", { params });
  return response.data;
};

export const getGraphIndividuals = async (params = {}) => {
  const response = await api.get("/graph/individuals", { params });
  return response.data;
};

export const getGraphRelations = async (params = {}) => {
  const response = await api.get("/graph/relations", { params });
  return response.data;
};

export const getGraphVisualization = async (params = {}) => {
  const response = await api.get("/graph/visualization", { params });
  return response.data;
};

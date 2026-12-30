import api from "./api";

export const searchOntology = async ({ q, entity_type, limit } = {}) => {
  const params = {};

  if (q !== undefined) params.q = q;
  if (entity_type) params.entity_type = entity_type;
  if (limit !== undefined) params.limit = limit;

  const response = await api.get("/semantic-search", { params });
  return response.data;
};

export const getSemanticSuggestions = async (q, params = {}) => {
  const response = await api.get("/semantic-search/suggestions", {
    params: { ...params, q },
  });
  return response.data;
};

export const getOntologySchema = async (params = {}) => {
  const response = await api.get("/semantic-search/schema", { params });
  return response.data;
};

export const getSemanticDiscovery = async (entityId) => {
  const response = await api.get(
    `/semantic-search/discover/${encodeURIComponent(entityId)}`
  );
  return response.data;
};

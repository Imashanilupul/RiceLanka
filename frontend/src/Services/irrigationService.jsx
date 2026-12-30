import api from "./api";

export const getIrrigationRecords = async (params = {}) => {
  const response = await api.get("/irrigation", { params });
  return response.data;
};

export const getIrrigationRecordById = async (recordId) => {
  const response = await api.get(
    `/irrigation/${encodeURIComponent(recordId)}`
  );
  return response.data;
};

export const getIrrigationTypes = async (params = {}) => {
  const response = await api.get("/irrigation/types", { params });
  return response.data;
};

export const compareIrrigationTypes = async (
  irrigationSystemIds = [],
  params = {}
) => {
  const response = await api.get("/irrigation/compare", {
    params: {
      ...params,
      irrigation_system_ids: Array.isArray(irrigationSystemIds)
        ? irrigationSystemIds.join(",")
        : irrigationSystemIds,
    },
  });
  return response.data;
};

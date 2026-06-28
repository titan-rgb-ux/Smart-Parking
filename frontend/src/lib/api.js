import axios from "axios";

const api = axios.create({
  baseURL: "/api",
});

// Slots
export const getSlots = (status) =>
  api.get("/slots", { params: status ? { status } : {} }).then((r) => r.data);

export const createSlot = (data) =>
  api.post("/slots", data).then((r) => r.data);

export const updateSlot = (id, data) =>
  api.put(`/slots/${id}`, data).then((r) => r.data);

export const deleteSlot = (id) =>
  api.delete(`/slots/${id}`);

// Stats
export const getStats = () =>
  api.get("/stats").then((r) => r.data);

// Activity
export const getActivity = (limit = 50) =>
  api.get("/activity", { params: { limit } }).then((r) => r.data);

// Sensor update
export const sensorUpdate = (data) =>
  api.post("/sensor-update", data).then((r) => r.data);

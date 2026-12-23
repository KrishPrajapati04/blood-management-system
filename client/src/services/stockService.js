import api from "./api";

export async function getStocks({ signal } = {}) {
  const response = await api.get("/stocks", { signal });
  return response.data.data.stocks;
}

export async function getStockMovements({ page = 1, bloodGroup, type, direction, signal } = {}) {
  const response = await api.get("/stocks/movements", {
    params: { page, limit: 10, ...(bloodGroup ? { bloodGroup } : {}), ...(type ? { type } : {}), ...(direction ? { direction } : {}) },
    signal,
  });
  return response.data.data;
}

export async function restockBlood(group, unitsToAdd) {
  const response = await api.patch(`/stocks/${encodeURIComponent(group)}/restock`, { unitsToAdd });
  return response.data.data;
}

export async function updateMinimumUnits(group, minimumUnits) {
  const response = await api.patch(`/stocks/${encodeURIComponent(group)}/minimum-units`, { minimumUnits });
  return response.data.data.stock;
}

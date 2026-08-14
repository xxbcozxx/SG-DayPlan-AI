/**
 * 03 SingStat TableBuilder — keyless.
 *
 * Used for cost-of-living context: what a day out costs relative to the CPI,
 * shown next to the budget so a visitor can tell whether their number is
 * generous or tight for Singapore.
 */

import { request } from '../http.js';

const BASE = 'https://tablebuilder.singstat.gov.sg/api/table';

// `searchOption` is required by the API — omitting it returns an error.
export const findTables = (keyword, searchOption = 'title') =>
  request(`${BASE}/resourceid?keyword=${encodeURIComponent(keyword)}&searchOption=${searchOption}`, {
    ttl: 24 * 60 * 60_000, retries: 1, timeout: 20000,
  });

export const tableMetadata = (id) =>
  request(`${BASE}/metadata/${encodeURIComponent(id)}`, { ttl: 24 * 60 * 60_000, retries: 1, timeout: 20000 });

export const tableData = (id, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request(`${BASE}/tabledata/${encodeURIComponent(id)}${qs ? `?${qs}` : ''}`, {
    ttl: 6 * 60 * 60_000, retries: 1, timeout: 20000,
  });
};

export const TABLES = {
  cpiMonthly: 'M213751',
  gdp: 'M015021',
  population: 'M810001',
};

/** Latest CPI reading, flattened out of the nested TableBuilder response. */
export async function latestCPI() {
  const res = await tableData(TABLES.cpiMonthly, { limit: 3 });
  const rows = res?.Data?.row || [];
  const allItems = rows.find((r) => /all items/i.test(r.rowText || '')) || rows[0];
  const points = allItems?.columns || [];
  const latest = points[points.length - 1] || points[0];
  return {
    table: res?.Data?.title || 'Consumer Price Index',
    series: allItems?.rowText || null,
    period: latest?.key || null,
    value: latest?.value != null ? Number(latest.value) : null,
    updated: res?.Data?.dataLastUpdated || null,
  };
}

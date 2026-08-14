/**
 * 01 Real-time SG + 02 Datasets — data.gov.sg.
 *
 * Two hosts with two different envelopes:
 *   v2 (api-open.data.gov.sg)  -> { code, data, errorMsg }
 *   v1 (api.data.gov.sg)       -> bare payload
 * Everything here is keyless and is the backbone of the planner.
 */

import { request } from '../http.js';

const V2 = 'https://api-open.data.gov.sg/v2/real-time/api';
const V1 = 'https://api.data.gov.sg/v1';
const DATASTORE = 'https://data.gov.sg/api/action/datastore_search';
const METADATA = 'https://api-production.data.gov.sg/v2/public/api/datasets';

const unwrap = (payload) => {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    if (payload.code !== undefined && payload.code !== 0 && payload.errorMsg) {
      throw new Error(payload.errorMsg);
    }
    return payload.data;
  }
  return payload;
};

const v2 = (path, ttl) => request(`${V2}/${path}`, { ttl, retries: 2 }).then(unwrap);

// Weather refreshes slowly; readings every 5 min. TTLs match reality.
export const twoHourForecast = () => v2('two-hr-forecast', 5 * 60_000);
export const twentyFourHourForecast = () => v2('twenty-four-hr-forecast', 20 * 60_000);
export const fourDayOutlook = () => v2('four-day-outlook', 60 * 60_000);
export const airTemperature = () => v2('air-temperature', 4 * 60_000);
export const rainfall = () => v2('rainfall', 3 * 60_000);
export const psi = () => v2('psi', 10 * 60_000);
export const pm25 = () => v2('pm25', 10 * 60_000);
export const uv = () => v2('uv', 15 * 60_000);
export const relativeHumidity = () => v2('relative-humidity', 5 * 60_000);
export const windSpeed = () => v2('wind-speed', 5 * 60_000);

// v1 — never migrated, bare responses.
export const carparkAvailability = () =>
  request(`${V1}/transport/carpark-availability`, { ttl: 60_000, retries: 1 });
export const taxiAvailability = () =>
  request(`${V1}/transport/taxi-availability`, { ttl: 60_000, retries: 1 });

/** HDB resale transactions — used for the neighbourhood cost-context panel. */
export function resaleSearch({ limit = 5, filters } = {}) {
  const params = new URLSearchParams({ resource_id: 'd_8b84c4ee58e3cfc0ece0d773c8ca6abc', limit: String(limit) });
  if (filters) params.set('filters', JSON.stringify(filters));
  return request(`${DATASTORE}?${params}`, { ttl: 30 * 60_000, retries: 1 });
}

export const resaleMetadata = () =>
  request(`${METADATA}/d_8b84c4ee58e3cfc0ece0d773c8ca6abc/metadata`, { ttl: 6 * 60 * 60_000 });

/**
 * Readings endpoints all share a { stations, readings } shape. Flatten the
 * latest reading into station-tagged values so the engine can do lookups.
 */
export function flattenReadings(payload) {
  const stations = payload?.stations || [];
  const latest = payload?.readings?.[0];
  if (!latest) return { timestamp: null, points: [], unit: payload?.readingUnit || '' };
  const byId = new Map(stations.map((s) => [s.id, s]));
  const points = (latest.data || [])
    .map((d) => {
      const st = byId.get(d.stationId);
      if (!st?.location) return null;
      return {
        id: d.stationId,
        name: st.name,
        lat: st.location.latitude,
        lng: st.location.longitude,
        value: d.value,
      };
    })
    .filter(Boolean);
  return { timestamp: latest.timestamp, points, unit: payload?.readingUnit || '', type: payload?.readingType || '' };
}

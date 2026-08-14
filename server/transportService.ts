/**
 * Singapore Transport Telemetry Service
 * - data.gov.sg v1 host for carparks & taxis
 * - LTA DataMall v3 for live bus arrivals, carparks, incidents, and MRT status
 */

const DATA_GOV_V1_BASE = 'https://api.data.gov.sg/v1/transport';
const LTA_DATAMALL_BASE = 'https://datamall2.mytransport.sg/ltaodataservice';

const LTA_KEY = process.env.LTA_DATAMALL_KEY || '6b086a5480943205cef8f585d891cba2';

async function fetchJson<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Singapore-AI-DayPlanner/1.0',
        ...headers,
      },
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      console.warn(`[TransportService] URL ${url} responded with status ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn(`[TransportService] Fetch error for ${url}:`, err);
    return null;
  }
}

export const transportService = {
  // 1. data.gov.sg v1 Carpark Availability
  async getCarparkAvailabilityV1() {
    return fetchJson(`${DATA_GOV_V1_BASE}/carpark-availability`);
  },

  // 2. data.gov.sg v1 Taxi Availability
  async getTaxiAvailabilityV1() {
    return fetchJson(`${DATA_GOV_V1_BASE}/taxi-availability`);
  },

  // 3. LTA DataMall v3 Bus Arrival by stop code (and optional service)
  async getLtaBusArrival(busStopCode: string = '83139', serviceNo?: string) {
    let url = `${LTA_DATAMALL_BASE}/v3/BusArrival?BusStopCode=${encodeURIComponent(busStopCode)}`;
    if (serviceNo) {
      url += `&ServiceNo=${encodeURIComponent(serviceNo)}`;
    }
    return fetchJson(url, {
      AccountKey: LTA_KEY,
    });
  },

  // 4. LTA DataMall CarParkAvailabilityv2 (HDB + LTA + URA live lots)
  async getLtaCarparkAvailability() {
    return fetchJson(`${LTA_DATAMALL_BASE}/CarParkAvailabilityv2`, {
      AccountKey: LTA_KEY,
    });
  },

  // 5. LTA DataMall Traffic Incidents
  async getLtaTrafficIncidents() {
    return fetchJson(`${LTA_DATAMALL_BASE}/TrafficIncidents`, {
      AccountKey: LTA_KEY,
    });
  },

  // 6. LTA DataMall Train Service Alerts (MRT/LRT disruptions)
  async getLtaTrainServiceAlerts() {
    return fetchJson(`${LTA_DATAMALL_BASE}/TrainServiceAlerts`, {
      AccountKey: LTA_KEY,
    });
  },
};

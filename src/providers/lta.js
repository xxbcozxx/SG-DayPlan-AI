/**
 * 04 LTA DataMall.
 *
 * Everything here needs an AccountKey header. When the key is missing or
 * rejected, these throw a clear error and the planner carries on without
 * live bus and train data — it never blocks a plan.
 */

import { request } from '../http.js';
import { config } from '../config.js';

const BASE = 'https://datamall2.mytransport.sg/ltaodataservice';

export const hasKey = () => !!config.lta.accountKey;

function headers() {
  if (!hasKey()) {
    const err = new Error('LTA DataMall needs LTA_ACCOUNT_KEY (see .env.example)');
    err.status = 401;
    throw err;
  }
  return { AccountKey: config.lta.accountKey, accept: 'application/json' };
}

/** Next buses at a stop. Refreshes every 20 s upstream, so cache briefly. */
export async function busArrival(busStopCode, serviceNo) {
  const params = new URLSearchParams({ BusStopCode: String(busStopCode) });
  if (serviceNo) params.set('ServiceNo', String(serviceNo));
  const res = await request(`${BASE}/v3/BusArrival?${params}`, {
    ttl: 18_000, headers: headers(), retries: 1,
  });
  return normaliseArrivals(res);
}

export const trainServiceAlerts = () =>
  request(`${BASE}/TrainServiceAlerts`, { ttl: 60_000, headers: headers(), retries: 1 });

export const trafficIncidents = () =>
  request(`${BASE}/TrafficIncidents`, { ttl: 2 * 60_000, headers: headers(), retries: 1 });

export const carParkAvailability = () =>
  request(`${BASE}/CarParkAvailabilityv2`, { ttl: 60_000, headers: headers(), retries: 1 });

function normaliseArrivals(res) {
  const services = res?.Services || [];
  const mins = (iso) => {
    if (!iso) return null;
    const d = (new Date(iso) - Date.now()) / 60000;
    return Number.isFinite(d) ? Math.max(0, Math.round(d)) : null;
  };
  return {
    busStopCode: res?.BusStopCode || null,
    services: services.map((s) => ({
      service: s.ServiceNo,
      operator: s.Operator,
      arrivals: [s.NextBus, s.NextBus2, s.NextBus3]
        .filter((b) => b && b.EstimatedArrival)
        .map((b) => ({
          minutes: mins(b.EstimatedArrival),
          load: { SEA: 'Seats available', SDA: 'Standing', LSD: 'Limited standing' }[b.Load] || b.Load,
          type: { SD: 'Single deck', DD: 'Double deck', BD: 'Bendy' }[b.Type] || b.Type,
          wheelchair: b.Feature === 'WAB',
        })),
    })),
  };
}

/**
 * Train alerts reduced to the question the planner actually asks: is any line
 * I am about to use in trouble?
 */
export function affectedLines(alertPayload) {
  const value = alertPayload?.value;
  const rec = Array.isArray(value) ? value[0] : value;
  if (!rec || rec.Status === 1) return { disrupted: false, lines: [], message: null };
  const lines = (rec.AffectedSegments || []).map((s) => s.Line).filter(Boolean);
  return {
    disrupted: true,
    lines: [...new Set(lines)],
    message: (rec.Message || []).map((m) => m.Content).join(' ') || 'Service disruption reported',
  };
}

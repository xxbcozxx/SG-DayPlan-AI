/**
 * Turns raw NEA feeds into the two numbers the planner actually needs:
 * how likely is rain on this bit of pavement, and how unpleasant is standing
 * in the sun here.
 *
 * The 2-hour nowcast is per-area (47 areas), so every point on a route can be
 * matched to its own forecast rather than a single island-wide guess. Live
 * rain gauges then confirm or deny it — a forecast saying "showers" while
 * every nearby gauge reads zero is weaker evidence than both agreeing.
 */

import { haversine, nearest } from './geo.js';
import * as datagov from '../providers/datagov.js';
import { flattenReadings } from '../providers/datagov.js';
import { settle } from '../http.js';

/** Forecast text -> probability of getting wet while walking through it. */
const RAIN_PROB = [
  [/thundery showers/i, 0.82],
  [/heavy (rain|showers)/i, 0.85],
  [/passing showers/i, 0.55],
  [/light (rain|showers)/i, 0.45],
  [/showers/i, 0.65],
  [/rain/i, 0.6],
  [/hazy|mist|fog/i, 0.1],
  [/cloudy/i, 0.18],
  [/partly cloudy/i, 0.1],
  [/fair|sunny|clear/i, 0.04],
];

export function rainProbability(text = '') {
  for (const [re, p] of RAIN_PROB) if (re.test(text)) return p;
  return 0.15;
}

export function isWet(text = '') {
  return /shower|rain|thunder/i.test(text);
}

/** Everything the planner needs about right now, fetched once per plan. */
export async function collectConditions() {
  const [two, day, temp, rain, air, ultraviolet, humid, wind] = await Promise.all([
    settle('two-hr-forecast', datagov.twoHourForecast()),
    settle('twenty-four-hr-forecast', datagov.twentyFourHourForecast()),
    settle('air-temperature', datagov.airTemperature()),
    settle('rainfall', datagov.rainfall()),
    settle('psi', datagov.psi()),
    settle('uv', datagov.uv()),
    settle('relative-humidity', datagov.relativeHumidity()),
    settle('wind-speed', datagov.windSpeed()),
  ]);

  const areas = (two.ok && two.data?.area_metadata) || [];
  const forecasts = (two.ok && two.data?.items?.[0]?.forecasts) || [];
  const validPeriod = (two.ok && two.data?.items?.[0]?.valid_period) || null;
  const forecastByArea = new Map(forecasts.map((f) => [f.area, f.forecast]));

  const gauges = rain.ok ? flattenReadings(rain.data) : { points: [], timestamp: null };
  const temps = temp.ok ? flattenReadings(temp.data) : { points: [] };
  const humids = humid.ok ? flattenReadings(humid.data) : { points: [] };
  const winds = wind.ok ? flattenReadings(wind.data) : { points: [] };

  const psiReadings = air.ok ? air.data?.items?.[0]?.readings : null;
  const psiRegions = air.ok ? air.data?.regionMetadata || [] : [];

  const uvIndex = (() => {
    const list = ultraviolet.ok ? ultraviolet.data?.records?.[0]?.index || [] : [];
    if (!list.length) return null;
    const sorted = [...list].sort((a, b) => new Date(b.hour) - new Date(a.hour));
    return { value: sorted[0].value, hour: sorted[0].hour };
  })();

  const dayRecord = day.ok ? day.data?.records?.[0] : null;

  const avg = (pts) => (pts.length ? pts.reduce((s, p) => s + p.value, 0) / pts.length : null);

  return {
    fetchedAt: new Date().toISOString(),
    validPeriod,
    areas,
    forecastByArea,
    gauges,
    temps,
    humids,
    winds,
    uvIndex,
    psiReadings,
    psiRegions,
    dayRecord,
    islandTemp: avg(temps.points),
    islandHumidity: avg(humids.points),
    islandWind: avg(winds.points),
    wetAreas: forecasts.filter((f) => isWet(f.forecast)).map((f) => f.area),
    sources: { two, day, temp, rain, air, ultraviolet, humid, wind },
  };
}

/** Nowcast at a point: nearest forecast area, cross-checked against gauges. */
export function forecastAtPoint(conditions, point) {
  const areaHit = nearest(point, conditions.areas, (a) => ({
    lat: a.label_location.latitude, lng: a.label_location.longitude,
  }), 1);

  const area = areaHit[0]?.item?.name || null;
  const text = area ? conditions.forecastByArea.get(area) || 'Unknown' : 'Unknown';
  let probability = rainProbability(text);

  // Live gauges within 6 km either back the forecast or undercut it.
  const near = nearest(point, conditions.gauges.points || [], (p) => p, 6, 6000);
  const wettest = near.reduce((max, g) => Math.max(max, g.item.value || 0), 0);
  let gaugeNote = null;
  if (wettest >= 0.2) {
    probability = Math.min(0.95, Math.max(probability, 0.55) + 0.2);
    gaugeNote = `rain measured now (${wettest.toFixed(1)} mm/5min nearby)`;
  } else if (near.length >= 3 && wettest === 0 && probability > 0.5) {
    probability *= 0.7; // forecast says wet, ground says dry — soften it
    gaugeNote = 'forecast is wet but nearby gauges are dry';
  }

  return { area, text, probability: Math.round(probability * 100) / 100, gaugeMm: wettest, gaugeNote };
}

export function psiAtPoint(conditions, point) {
  if (!conditions.psiReadings) return null;
  const hit = nearest(point, conditions.psiRegions, (r) => ({
    lat: r.labelLocation.latitude, lng: r.labelLocation.longitude,
  }), 1);
  const region = hit[0]?.item?.name;
  if (!region) return null;
  return {
    region,
    psi: conditions.psiReadings.psi_twenty_four_hourly?.[region] ?? null,
    pm25: conditions.psiReadings.pm25_twenty_four_hourly?.[region] ?? null,
  };
}

export function tempAtPoint(conditions, point) {
  const hit = nearest(point, conditions.temps.points || [], (p) => p, 1, 15000);
  return hit[0]?.item?.value ?? conditions.islandTemp;
}

/**
 * When does the wet patch pass? The 24-hour outlook is split into 6-hour
 * blocks per region — the first dry block tells us whether waiting beats
 * walking, and roughly how long the wait is.
 */
export function clearingOutlook(conditions, point) {
  const record = conditions.dayRecord;
  if (!record?.periods?.length) return null;

  const regionHit = nearest(point, conditions.psiRegions.length ? conditions.psiRegions : [], (r) => ({
    lat: r.labelLocation.latitude, lng: r.labelLocation.longitude,
  }), 1);
  const region = regionHit[0]?.item?.name || 'central';
  const now = Date.now();

  for (const period of record.periods) {
    const end = new Date(period.timePeriod.end).getTime();
    if (end < now) continue;
    const text = period.regions?.[region]?.text || period.regions?.central?.text || '';
    const start = new Date(period.timePeriod.start).getTime();
    if (!isWet(text)) {
      return {
        region,
        dryFrom: new Date(Math.max(start, now)).toISOString(),
        minutesAway: Math.max(0, Math.round((Math.max(start, now) - now) / 60000)),
        text,
        label: period.timePeriod.text,
      };
    }
  }
  return { region, dryFrom: null, minutesAway: null, text: 'wet through the outlook window', label: null };
}

/** Plain-language summary used at the top of the plan. */
export function describe(conditions) {
  const bits = [];
  if (conditions.islandTemp != null) bits.push(`${conditions.islandTemp.toFixed(1)}°C`);
  if (conditions.islandHumidity != null) bits.push(`${Math.round(conditions.islandHumidity)}% humidity`);
  if (conditions.uvIndex) bits.push(`UV ${conditions.uvIndex.value}`);
  const wet = conditions.wetAreas.length;
  if (wet === 0) bits.push('no rain forecast anywhere on the island');
  else if (wet <= 5) bits.push(`showers forecast in ${wet} area${wet > 1 ? 's' : ''}`);
  else bits.push(`showers forecast across ${wet} areas`);
  return bits.join(' · ');
}

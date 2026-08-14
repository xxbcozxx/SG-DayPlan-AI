/**
 * Turning what someone typed into a point on the map.
 *
 * Order matters. Raw coordinates win, then the bundled gazetteer (instant, and
 * it knows "Jewel" means Jewel Changi Airport), then rail stations, then
 * OneMap for everything else — postal codes, block numbers, office towers.
 * OneMap is last because it is the only step that can rate-limit, and the
 * common cases should never depend on it.
 */

import { searchPlacesScored, PLACES } from '../data/places.js';
import { STATIONS, STATION_CODES, stationPos } from '../data/rail-network.js';
import { inSingapore, haversine } from './geo.js';
import * as onemap from '../providers/onemap.js';

const COORD_RE = /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{2,3}\.\d+)\s*$/;

function stationMatches(query) {
  const q = query.trim().toLowerCase().replace(/\s+(mrt|lrt)(\s+station)?$/i, '');
  const out = [];
  for (const name of Object.keys(STATIONS)) {
    const n = name.toLowerCase();
    let score = 0;
    // An exact station name outranks everything: this is a transport planner,
    // so "Bugis" should mean the station, not a shop that shares the name.
    if (n === q) score = 100;
    else if (n.startsWith(q)) score = 72;
    else if (n.includes(q)) score = 52;
    if ((STATION_CODES[name] || []).some((c) => c.toLowerCase() === q)) score = 99;
    if (score) {
      const pos = stationPos(name);
      out.push({
        score,
        result: {
          name: `${name} MRT Station`,
          address: (STATION_CODES[name] || []).join(' / '),
          lat: pos.lat, lng: pos.lng,
          source: 'rail-network',
          kind: 'station',
        },
      });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Suggestions for the type-ahead. Never throws. */
export async function suggest(query, { limit = 8 } = {}) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const coord = COORD_RE.exec(q);
  if (coord) {
    const point = { lat: Number(coord[1]), lng: Number(coord[2]) };
    if (inSingapore(point)) {
      return [{ name: `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`, address: 'Coordinates', ...point, source: 'coordinates' }];
    }
  }

  // Score everything on one scale, then rank — so a station, a mall and an
  // OneMap address compete fairly instead of appearing in source order.
  const scored = [
    ...stationMatches(q).slice(0, 5),
    ...searchPlacesScored(q).slice(0, limit).map(({ place: p, score }) => ({
      score,
      result: {
        name: p.name, address: `${p.mrt} · ${p.kind}`, lat: p.lat, lng: p.lng,
        source: 'gazetteer', kind: p.kind, indoor: p.indoor,
      },
    })),
  ];

  const seen = new Set(scored.map((s) => s.result.name.toLowerCase()));
  if (scored.length < limit) {
    try {
      const remote = await onemap.search(q);
      remote.forEach((r, i) => {
        if (!inSingapore(r) || seen.has(r.name.toLowerCase())) return;
        seen.add(r.name.toLowerCase());
        const name = r.name.toLowerCase();
        // OneMap already ranks its own results; keep that order below local hits.
        const base = name === q ? 90 : name.startsWith(q) ? 66 : 46;
        scored.push({ score: base - i * 0.5, result: r });
      });
    } catch {
      // Rate-limited or offline — the local results still stand on their own.
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.result);
}

/** Resolve to exactly one point, or throw with something a human can act on. */
export async function resolvePlace(query, label = 'location') {
  const q = String(query || '').trim();
  if (!q) throw new Error(`Please enter a ${label}.`);

  const coord = COORD_RE.exec(q);
  if (coord) {
    const point = { lat: Number(coord[1]), lng: Number(coord[2]), name: `${coord[1]}, ${coord[2]}`, source: 'coordinates' };
    if (!inSingapore(point)) throw new Error(`Those coordinates are outside Singapore.`);
    return { ...point, address: 'Coordinates' };
  }

  const hits = await suggest(q, { limit: 5 });
  if (!hits.length) {
    throw new Error(`Could not find "${q}". Try a postal code, an MRT station, or a landmark.`);
  }
  const best = hits[0];
  return {
    name: best.name,
    address: best.address || '',
    lat: best.lat,
    lng: best.lng,
    source: best.source,
    alternatives: hits.slice(1, 4).map((h) => ({ name: h.name, lat: h.lat, lng: h.lng })),
  };
}

/** Nearest indoor place to a point — the "get under cover here" answer. */
export function nearestShelter(point, maxMetres = 1200) {
  let best = null;
  for (const p of PLACES) {
    if (!p.indoor) continue;
    const d = haversine(point, p);
    if (d <= maxMetres && (!best || d < best.metres)) best = { place: p, metres: Math.round(d) };
  }
  return best;
}

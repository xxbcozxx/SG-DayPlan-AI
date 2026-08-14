const R = 6371008.8; // mean Earth radius, metres
const rad = (d) => (d * Math.PI) / 180;

export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export const km = (m) => m / 1000;

export function midpoint(a, b) {
  return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
}

/** Evenly spaced points along a leg, for sampling weather along a route. */
export function samplePoints(a, b, count = 3) {
  const out = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    out.push({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });
  }
  return out;
}

export function nearest(point, items, getPos, limit = 1, maxMetres = Infinity) {
  const scored = [];
  for (const item of items) {
    const pos = getPos(item);
    if (!pos) continue;
    const d = haversine(point, pos);
    if (d <= maxMetres) scored.push({ item, metres: d });
  }
  scored.sort((x, y) => x.metres - y.metres);
  return scored.slice(0, limit);
}

/**
 * Walking time. Singapore pavements rarely run straight, so straight-line
 * distance is inflated before converting to minutes.
 */
export const WALK_SPEED_KMH = 4.6;
export const WALK_DETOUR_FACTOR = 1.28;

export function walkMinutes(metres) {
  return (km(metres) * WALK_DETOUR_FACTOR) / WALK_SPEED_KMH * 60;
}

export function walkDistanceMetres(a, b) {
  return haversine(a, b) * WALK_DETOUR_FACTOR;
}

export function bounds(points) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  return {
    south: Math.min(...lats), north: Math.max(...lats),
    west: Math.min(...lngs), east: Math.max(...lngs),
  };
}

export const SG_BOUNDS = { south: 1.13, north: 1.48, west: 103.58, east: 104.1 };

export function inSingapore(p) {
  return (
    p && Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
    p.lat >= SG_BOUNDS.south && p.lat <= SG_BOUNDS.north &&
    p.lng >= SG_BOUNDS.west && p.lng <= SG_BOUNDS.east
  );
}

export const round5 = (n) => Math.round(n * 1e5) / 1e5;

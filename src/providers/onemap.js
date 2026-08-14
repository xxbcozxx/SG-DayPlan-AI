/**
 * 05 OneMap.
 *
 * Search and the basemap tiles work without credentials (search returns
 * results alongside an advisory message), but it rate-limits hard — hence the
 * pacing in http.js and the long cache TTL here. Routing and reverse geocoding
 * genuinely require a token, minted from an email/password pair and valid for
 * three days.
 */

import { request } from '../http.js';
import { config } from '../config.js';

const BASE = 'https://www.onemap.gov.sg/api';

let tokenCache = { value: null, expires: 0, failedAt: 0 };

export function hasCredentials() {
  return !!(config.onemap.email && config.onemap.password);
}

export async function getToken() {
  if (!hasCredentials()) return null;
  if (tokenCache.value && tokenCache.expires > Date.now() + 60_000) return tokenCache.value;
  // Do not hammer the mint endpoint after a failure.
  if (Date.now() - tokenCache.failedAt < 5 * 60_000) return null;

  try {
    const res = await request(`${BASE}/auth/post/getToken`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: { email: config.onemap.email, password: config.onemap.password },
      timeout: 15000,
      retries: 0,
    });
    const token = res.access_token || res.accessToken;
    if (!token) throw new Error('token missing from OneMap response');
    const expiry = Number(res.expiry_timestamp) * 1000 || Date.now() + 3 * 24 * 3600_000;
    tokenCache = { value: token, expires: expiry, failedAt: 0 };
    return token;
  } catch (err) {
    tokenCache = { value: null, expires: 0, failedAt: Date.now() };
    throw err;
  }
}

async function authHeaders() {
  try {
    const token = await getToken();
    return token ? { Authorization: token } : {};
  } catch {
    return {};
  }
}

/** Address / place search. Works keyless; the token just removes the advisory. */
export async function search(query, { pageNum = 1 } = {}) {
  const params = new URLSearchParams({
    searchVal: query, returnGeom: 'Y', getAddrDetails: 'Y', pageNum: String(pageNum),
  });
  const res = await request(`${BASE}/common/elastic/search?${params}`, {
    ttl: 12 * 60 * 60_000, // addresses do not move
    retries: 2,
    timeout: 15000,
    headers: await authHeaders(),
  });
  return (res.results || [])
    .map((r) => ({
      name: titleCase(r.SEARCHVAL),
      address: titleCase(r.ADDRESS || ''),
      postal: r.POSTAL && r.POSTAL !== 'NIL' ? r.POSTAL : null,
      lat: Number(r.LATITUDE),
      lng: Number(r.LONGITUDE),
      source: 'onemap',
    }))
    .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
}

export async function reverseGeocode(lat, lng, { buffer = 60 } = {}) {
  const token = await getToken();
  if (!token) throw new Error('reverse geocoding needs OneMap credentials');
  const params = new URLSearchParams({
    location: `${lat},${lng}`, buffer: String(buffer), addressType: 'All',
  });
  const res = await request(`${BASE}/public/revgeocode?${params}`, {
    ttl: 60 * 60_000, headers: { Authorization: token }, retries: 1,
  });
  return (res.GeocodeInfo || []).map((g) => ({
    name: titleCase(g.BUILDINGNAME || g.ROAD || ''),
    address: titleCase([g.BLOCK, g.ROAD].filter(Boolean).join(' ')),
    postal: g.POSTALCODE || null,
    lat: Number(g.LATITUDE), lng: Number(g.LONGITUDE),
  }));
}

/**
 * Official routing. `pt` needs a date/time and mode; walk/drive/cycle do not.
 * Returns null (never throws) when no token exists, so the local engine can
 * simply carry on.
 */
export async function route(start, end, routeType = 'walk', extra = {}) {
  const token = await getToken().catch(() => null);
  if (!token) return null;

  const params = new URLSearchParams({
    start: `${start.lat},${start.lng}`,
    end: `${end.lat},${end.lng}`,
    routeType,
  });
  if (routeType === 'pt') {
    const now = new Date();
    params.set('date', extra.date || now.toISOString().slice(0, 10));
    params.set('time', extra.time || now.toTimeString().slice(0, 8));
    params.set('mode', extra.mode || 'TRANSIT');
    params.set('maxWalkDistance', String(extra.maxWalkDistance || 1000));
    params.set('numItineraries', String(extra.numItineraries || 3));
  }

  try {
    return await request(`${BASE}/public/routingsvc/route?${params}`, {
      ttl: 5 * 60_000, headers: { Authorization: token }, retries: 1, timeout: 18000,
    });
  } catch {
    return null;
  }
}

function titleCase(s) {
  return String(s)
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Mrt|Lrt|Hdb|Ura|Nus|Ntu|Smu|Sg)\b/gi, (m) => m.toUpperCase());
}

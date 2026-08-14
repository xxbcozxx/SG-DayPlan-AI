/**
 * OneMap SG Geospatial & Pedestrian Routing Service
 * Singapore Land Authority (SLA)
 */

const ONEMAP_BASE = 'https://www.onemap.gov.sg/api';

let cachedToken: string | null = process.env.ONEMAP_API_KEY || null;
let tokenExpiresAt: number = 0;

export const oneMapService = {
  // 1. Mint / Retrieve token
  async getToken(): Promise<string | null> {
    if (cachedToken && Date.now() < tokenExpiresAt) {
      return cachedToken;
    }

    const email = process.env.ONEMAP_EMAIL;
    const password = process.env.ONEMAP_PASSWORD;

    if (!email || !password) {
      return cachedToken; // May be preset in env or null
    }

    try {
      const res = await fetch(`${ONEMAP_BASE}/auth/post/getToken`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (res.ok) {
        const data = (await res.json()) as { access_token?: string; expiry_timestamp?: string };
        if (data.access_token) {
          cachedToken = data.access_token;
          tokenExpiresAt = Date.now() + 3 * 24 * 60 * 60 * 1000 - 60000; // ~3 days validity
          return cachedToken;
        }
      }
    } catch (err) {
      console.warn('[OneMapService] Failed to mint OneMap token:', err);
    }
    return cachedToken;
  },

  // 2. Geocode / Search Elastic
  async search(searchVal: string = 'raffles place', pageNum: number = 1) {
    const token = await this.getToken();
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'User-Agent': 'Singapore-AI-DayPlanner/1.0',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `${ONEMAP_BASE}/common/elastic/search?searchVal=${encodeURIComponent(searchVal)}&returnGeom=Y&getAddrDetails=Y&pageNum=${pageNum}`;
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn('[OneMapService] Search error:', err);
    }
    return null;
  },

  // 3. Reverse Geocode
  async reverseGeocode(location: string = '1.3,103.8', buffer: number = 40, addressType: string = 'All') {
    const token = await this.getToken();
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'User-Agent': 'Singapore-AI-DayPlanner/1.0',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `${ONEMAP_BASE}/public/revgeocode?location=${encodeURIComponent(location)}&buffer=${buffer}&addressType=${encodeURIComponent(addressType)}`;
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn('[OneMapService] RevGeocode error:', err);
    }
    return null;
  },

  // 4. Pedestrian & Transit Routing (walk | drive | cycle | pt)
  async getRoute(
    start: string = '1.320981,103.844150',
    end: string = '1.326762,103.8559',
    routeType: 'walk' | 'drive' | 'cycle' | 'pt' = 'walk'
  ) {
    const token = await this.getToken();
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'User-Agent': 'Singapore-AI-DayPlanner/1.0',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `${ONEMAP_BASE}/public/routingsvc/route?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&routeType=${encodeURIComponent(routeType)}`;
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn('[OneMapService] Routing error:', err);
    }
    return null;
  },
};

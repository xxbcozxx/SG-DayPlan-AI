/**
 * SG DayPlan AI — server.
 *
 * No framework, no dependencies. Two jobs: serve the static pages, and be the
 * only place that ever touches an API key. Nothing secret is sent to the
 * browser; the front end talks exclusively to /api/* on this origin.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import { config, capabilities, ROOT_DIR } from './src/config.js';
import { collectConditions, describe } from './src/engine/weather.js';
import { cacheStats, settle } from './src/http.js';
import { buildPlan } from './src/engine/planner.js';
import { writeBrief, deterministicBrief } from './src/engine/narrative.js';
import { suggest } from './src/engine/resolve.js';
import * as datagov from './src/providers/datagov.js';
import * as lta from './src/providers/lta.js';
import * as mas from './src/providers/mas.js';
import * as singstat from './src/providers/singstat.js';
import * as ura from './src/providers/ura.js';
import * as onemap from './src/providers/onemap.js';
import * as gemini from './src/providers/gemini.js';
import { CURRENCIES } from './src/data/currency.js';
import { LINES, STATIONS, STATION_CODES } from './src/data/rail-network.js';
import { PLACES } from './src/data/places.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

// Recent plans, so the brief can be generated without re-sending the plan.
const planStore = new Map();
const PLAN_TTL_MS = 30 * 60_000;

function rememberPlan(plan) {
  const id = randomUUID();
  planStore.set(id, { plan, expires: Date.now() + PLAN_TTL_MS });
  for (const [k, v] of planStore) if (v.expires < Date.now()) planStore.delete(k);
  while (planStore.size > 100) planStore.delete(planStore.keys().next().value);
  return id;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function sendJSON(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  });
  res.end(body);
}

function sendError(res, err, status) {
  const code = status || err?.status || 500;
  sendJSON(res, code >= 400 && code < 600 ? code : 500, {
    error: err?.message || String(err),
    detail: err?.bodyText || undefined,
  });
}

async function readBody(req, limit = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('Request body too large'), { status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
  }
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  if (!path.extname(rel)) rel += '.html';

  const filePath = path.join(PUBLIC_DIR, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!filePath.startsWith(PUBLIC_DIR)) return sendError(res, new Error('Forbidden'), 403);

  // Revalidate every asset instead of caching it blind. A max-age on JS means
  // that after any change, users keep running the old build until it expires —
  // a conditional request is cheap and that class of bug simply disappears.
  fs.stat(filePath, (statErr, stat) => {
    if (statErr || !stat.isFile()) {
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><meta charset="utf-8"><title>Not found</title><p style="font:15px system-ui;padding:3rem">Not found. <a href="/">Back to the planner</a>.</p>');
      return;
    }

    const etag = `W/"${stat.size.toString(16)}-${stat.mtimeMs.toString(36)}"`;
    const lastModified = stat.mtime.toUTCString();
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': 'no-cache',
      etag,
      'last-modified': lastModified,
    };

    if (req.headers['if-none-match'] === etag || req.headers['if-modified-since'] === lastModified) {
      res.writeHead(304, headers);
      return res.end();
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500, { 'content-type': 'text/plain' });
        return res.end('Could not read file');
      }
      res.writeHead(200, { ...headers, 'content-length': data.length });
      res.end(data);
    });
  });
}

// --------------------------------------------------------------------------
// API
// --------------------------------------------------------------------------

const routes = {
  'GET /api/health': async () => ({
    ok: true,
    time: new Date().toISOString(),
    cache: cacheStats(),
    node: process.version,
  }),

  'GET /api/capabilities': async () => {
    const caps = capabilities();
    // "Key is set" is not the same as "key works". Verify the one source where
    // a rejected key is likely, so the status list is not quietly wrong. The
    // response is cached upstream, so this costs one call a minute at most.
    if (lta.hasKey()) {
      const probe = await settle('lta-probe', lta.trainServiceAlerts());
      const entry = caps.find((c) => c.id === 'lta');
      if (entry && !probe.ok) {
        entry.ready = false;
        entry.rejected = true;
        entry.note = /\b401\b/.test(probe.error || '')
          ? 'Key is set but DataMall rejected it (HTTP 401). Verify the account at datamall.lta.gov.sg.'
          : `Key is set but DataMall is unreachable (${probe.error}).`;
      }
    }
    return { capabilities: caps, detourCapMinutes: config.tuning.detourAbsCapMin };
  },

  'GET /api/currencies': async () => ({
    base: 'SGD',
    currencies: Object.entries(CURRENCIES).map(([code, meta]) => ({ code, ...meta })),
    rates: await mas.rates(),
  }),

  'GET /api/suggest': async (url) => ({
    query: url.searchParams.get('q') || '',
    results: await suggest(url.searchParams.get('q') || '', { limit: 8 }),
  }),

  'POST /api/plan': async (url, req) => {
    const body = await readBody(req);
    const plan = await buildPlan({
      origin: body.origin,
      destination: body.destination,
      budget: body.budget,
      currency: body.currency || 'SGD',
      concession: body.concession || 'adult',
      priority: body.priority || 'balanced',
    });
    plan.brief = { text: deterministicBrief(plan), source: 'deterministic', pending: gemini.hasKey() };
    plan.id = rememberPlan(plan);
    return plan;
  },

  // Same planner, reachable by URL so the results tab can own its own state
  // and be refreshed or shared without going back to the form.
  'GET /api/plan': async (url) => {
    const plan = await buildPlan({
      origin: url.searchParams.get('from'),
      destination: url.searchParams.get('to'),
      budget: url.searchParams.get('budget') || null,
      currency: url.searchParams.get('currency') || 'SGD',
      concession: url.searchParams.get('concession') || 'adult',
      priority: url.searchParams.get('priority') || 'balanced',
    });
    plan.brief = { text: deterministicBrief(plan), source: 'deterministic', pending: gemini.hasKey() };
    plan.id = rememberPlan(plan);
    return plan;
  },

  'GET /api/brief': async (url) => {
    const id = url.searchParams.get('id');
    const entry = id && planStore.get(id);
    if (!entry || entry.expires < Date.now()) {
      throw Object.assign(new Error('That plan has expired — run it again.'), { status: 404 });
    }
    return await writeBrief(entry.plan);
  },

  // --- 01 Real-time SG ---
  'GET /api/weather/overview': async () => {
    const [two, day, four, temp, rain, psi, pm, uv, hum, wind] = await Promise.all([
      settle('two-hr', datagov.twoHourForecast()),
      settle('24-hr', datagov.twentyFourHourForecast()),
      settle('4-day', datagov.fourDayOutlook()),
      settle('air-temperature', datagov.airTemperature()),
      settle('rainfall', datagov.rainfall()),
      settle('psi', datagov.psi()),
      settle('pm25', datagov.pm25()),
      settle('uv', datagov.uv()),
      settle('humidity', datagov.relativeHumidity()),
      settle('wind', datagov.windSpeed()),
    ]);
    return { twoHour: two, twentyFourHour: day, fourDay: four, airTemperature: temp, rainfall: rain, psi, pm25: pm, uv, humidity: hum, wind };
  },

  // Lightweight island snapshot for the planner page header.
  'GET /api/conditions/now': async () => {
    const c = await collectConditions();
    return {
      summary: describe(c),
      fetchedAt: c.fetchedAt,
      validPeriod: c.validPeriod,
      tempC: c.islandTemp != null ? Math.round(c.islandTemp * 10) / 10 : null,
      humidity: c.islandHumidity != null ? Math.round(c.islandHumidity) : null,
      uv: c.uvIndex,
      wetAreas: c.wetAreas,
      areaForecasts: [...c.forecastByArea.entries()].map(([area, forecast]) => {
        const meta = c.areas.find((a) => a.name === area);
        return { area, forecast, lat: meta?.label_location?.latitude, lng: meta?.label_location?.longitude };
      }),
    };
  },

  // --- 02 Datasets ---
  'GET /api/datasets/overview': async (url) => {
    const town = url.searchParams.get('town');
    const flatType = url.searchParams.get('flat_type');
    const filters = town || flatType
      ? { ...(town ? { town: town.toUpperCase() } : {}), ...(flatType ? { flat_type: flatType.toUpperCase() } : {}) }
      : undefined;
    const [carparks, taxis, resale, meta] = await Promise.all([
      settle('carpark-availability', datagov.carparkAvailability()),
      settle('taxi-availability', datagov.taxiAvailability()),
      settle('resale', datagov.resaleSearch({ limit: 5, filters })),
      settle('resale-metadata', datagov.resaleMetadata()),
    ]);
    return { carparks, taxis, resale, metadata: meta, filters: filters || null };
  },

  // --- 03 SingStat ---
  'GET /api/singstat/overview': async (url) => {
    const keyword = url.searchParams.get('keyword') || 'consumer price index';
    const [found, meta, cpi, gdp] = await Promise.all([
      settle('resourceid', singstat.findTables(keyword, url.searchParams.get('searchOption') || 'title')),
      settle('metadata', singstat.tableMetadata(singstat.TABLES.cpiMonthly)),
      settle('cpi', singstat.tableData(singstat.TABLES.cpiMonthly, { limit: 6 })),
      settle('gdp', singstat.tableData(singstat.TABLES.gdp, { seriesNoORrowNo: 1, timeFilter: '2024,2025' })),
    ]);
    return { keyword, found, metadata: meta, cpi, gdp };
  },

  // --- 04 LTA DataMall ---
  'GET /api/lta/overview': async (url) => {
    if (!lta.hasKey()) {
      return { available: false, reason: 'LTA_ACCOUNT_KEY is not set.', envVar: 'LTA_ACCOUNT_KEY' };
    }
    const stop = url.searchParams.get('busStopCode') || '83139';
    const [bus, alerts, incidents, carparks] = await Promise.all([
      settle('bus-arrival', lta.busArrival(stop, url.searchParams.get('serviceNo') || undefined)),
      settle('train-alerts', lta.trainServiceAlerts()),
      settle('traffic-incidents', lta.trafficIncidents()),
      settle('carpark-availability', lta.carParkAvailability()),
    ]);
    // A key that is present but rejected is a different problem from no key at
    // all, and needs a different fix. Say which one it is.
    const calls = [bus, alerts, incidents, carparks];
    const keyRejected = calls.every((c) => !c.ok) && calls.some((c) => /\b401\b/.test(c.error || ''));
    return {
      available: true,
      keyRejected,
      keyNote: keyRejected
        ? 'The AccountKey is set but DataMall rejected it with HTTP 401 on every endpoint. The key is invalid, not yet activated, or the DataMall account is unverified.'
        : null,
      busStopCode: stop, bus, alerts, incidents, carparks,
    };
  },

  // --- 05 OneMap ---
  'GET /api/onemap/search': async (url) => {
    const q = url.searchParams.get('q') || '';
    if (!q) throw Object.assign(new Error('q is required'), { status: 400 });
    return { query: q, credentials: onemap.hasCredentials(), results: await onemap.search(q) };
  },

  'GET /api/onemap/route': async (url) => {
    const parse = (s) => {
      const [lat, lng] = String(s || '').split(',').map(Number);
      return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    };
    const start = parse(url.searchParams.get('start'));
    const end = parse(url.searchParams.get('end'));
    if (!start || !end) throw Object.assign(new Error('start and end must be "lat,lng"'), { status: 400 });
    const result = await onemap.route(start, end, url.searchParams.get('routeType') || 'walk');
    return {
      credentials: onemap.hasCredentials(),
      available: !!result,
      note: result ? null : 'OneMap routing needs ONEMAP_EMAIL and ONEMAP_PASSWORD. The bundled rail engine is used instead.',
      result,
    };
  },

  // --- 06 MAS ---
  'GET /api/mas/overview': async () => {
    const rates = await mas.rates();
    const sora = mas.hasKey() ? await settle('sora', mas.soraRaw({ limit: 5 })) : { ok: false, error: 'MAS_KEY_ID is not set.' };
    return { hasKey: mas.hasKey(), rates, sora };
  },

  // --- 07 URA ---
  'GET /api/ura/overview': async () => {
    if (!ura.hasKey()) return { available: false, reason: 'URA_ACCESS_KEY is not set.', envVar: 'URA_ACCESS_KEY' };
    const [availability, details] = await Promise.all([
      settle('carpark-availability', ura.carParkAvailability()),
      settle('carpark-details', ura.carParkDetails()),
    ]);
    return { available: true, availability, details };
  },

  // --- 08 Gemini ---
  'GET /api/gemini/status': async () => ({
    configured: gemini.hasKey(),
    model: config.gemini.model,
    note: gemini.hasKey()
      ? 'Key loaded server-side. It is never sent to the browser.'
      : 'Set GEMINI_API_KEY to have the day brief written by Gemini. A deterministic brief is used until then.',
  }),

  // --- 09 Bundled data ---
  'GET /api/network': async () => ({
    lines: Object.entries(LINES).map(([id, l]) => ({
      id, name: l.name, short: l.short, color: l.color, stations: l.stations.length,
    })),
    stationCount: Object.keys(STATIONS).length,
    placeCount: PLACES.length,
    stations: Object.entries(STATIONS).map(([name, [lat, lng, ug]]) => ({
      name, lat, lng, underground: !!ug, codes: STATION_CODES[name] || [],
    })),
  }),

  'GET /api/places': async (url) => {
    const kind = url.searchParams.get('kind');
    const indoorOnly = url.searchParams.get('indoor') === '1';
    return {
      places: PLACES.filter((p) => (!kind || p.kind === kind) && (!indoorOnly || p.indoor))
        .map(({ searchKey, ...p }) => p),
    };
  },
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' });
    return res.end();
  }

  if (url.pathname.startsWith('/api/')) {
    const handler = routes[`${req.method} ${url.pathname}`];
    if (!handler) return sendError(res, new Error(`No such endpoint: ${req.method} ${url.pathname}`), 404);
    try {
      const payload = await handler(url, req, res);
      if (!res.writableEnded) sendJSON(res, 200, payload);
    } catch (err) {
      console.error(`[api] ${req.method} ${url.pathname} —`, err.message);
      sendError(res, err);
    }
    return;
  }

  serveStatic(req, res, url.pathname);
});

server.listen(config.port, () => {
  const caps = capabilities();
  const live = caps.filter((c) => c.ready).length;
  console.log(`\n  SG DayPlan AI  ->  http://localhost:${config.port}`);
  console.log(`  ${live}/${caps.length} data sources ready\n`);
  for (const c of caps) {
    const state = c.ready ? (c.upgraded === false ? 'basic' : 'ready') : 'needs key';
    console.log(`   ${c.num}  ${c.label.padEnd(16)} ${state.padEnd(10)} ${c.ready ? '' : c.envVar || ''}`);
  }
  console.log('');
});

process.on('unhandledRejection', (err) => console.error('[unhandled]', err));

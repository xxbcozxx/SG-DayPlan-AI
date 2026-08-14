import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Minimal .env loader — no dependency, no surprises. Later keys win.
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}
loadEnvFile(path.join(ROOT, '.env'));

const val = (k, d = '') => (process.env[k] || '').trim() || d;
const num = (k, d) => (Number.isFinite(+process.env[k]) && process.env[k] !== '' ? +process.env[k] : d);

export const ROOT_DIR = ROOT;

export const config = {
  port: num('PORT', 8787),
  lta: { accountKey: val('LTA_ACCOUNT_KEY') },
  onemap: { email: val('ONEMAP_EMAIL'), password: val('ONEMAP_PASSWORD') },
  mas: { keyId: val('MAS_KEY_ID') },
  ura: { accessKey: val('URA_ACCESS_KEY') },
  gemini: { apiKey: val('GEMINI_API_KEY'), model: val('GEMINI_MODEL', 'gemini-2.5-flash') },
  tuning: { detourAbsCapMin: num('DETOUR_ABS_CAP_MIN', 20) },
};

/**
 * What the app can do right now. Every provider degrades on its own, so the
 * UI can be honest about which panel is live and which needs a key.
 */
export function capabilities() {
  return [
    { id: 'realtime-sg', label: 'Real-time SG', num: '01', source: 'data.gov.sg v2', keyless: true, ready: true,
      note: 'Weather, rainfall, PSI, PM2.5, UV, humidity, wind, temperature.' },
    { id: 'datasets', label: 'Datasets', num: '02', source: 'data.gov.sg v1 + datastore', keyless: true, ready: true,
      note: 'Carpark and taxi availability, HDB resale datastore + metadata.' },
    { id: 'singstat', label: 'SingStat', num: '03', source: 'tablebuilder.singstat.gov.sg', keyless: true, ready: true,
      note: 'CPI, GDP and population tables for cost-of-day context.' },
    { id: 'lta', label: 'LTA DataMall', num: '04', source: 'datamall2.mytransport.sg', keyless: false,
      ready: !!config.lta.accountKey, envVar: 'LTA_ACCOUNT_KEY',
      note: 'Live bus arrivals, train alerts, traffic incidents, carpark lots.' },
    { id: 'onemap', label: 'OneMap', num: '05', source: 'onemap.gov.sg', keyless: 'partial', ready: true,
      upgraded: !!(config.onemap.email && config.onemap.password), envVar: 'ONEMAP_EMAIL / ONEMAP_PASSWORD',
      note: 'Search and basemap work keyless. Credentials add official routing.' },
    { id: 'mas', label: 'MAS', num: '06', source: 'eservices.mas.gov.sg', keyless: false,
      ready: !!config.mas.keyId, envVar: 'MAS_KEY_ID',
      note: 'Live SGD exchange rates for the currency switcher, plus SORA.' },
    { id: 'ura', label: 'URA Space', num: '07', source: 'eservice.ura.gov.sg', keyless: false,
      ready: !!config.ura.accessKey, envVar: 'URA_ACCESS_KEY',
      note: 'URA carpark availability and rates, private residential transactions.' },
    { id: 'gemini', label: 'Google · Gemini', num: '08', source: 'generativelanguage.googleapis.com', keyless: false,
      ready: !!config.gemini.apiKey, envVar: 'GEMINI_API_KEY',
      note: 'Writes the day brief. Falls back to a deterministic brief.' },
    { id: 'google-data', label: 'Google · Data', num: '09', source: 'local rail graph + gazetteer', keyless: true, ready: true,
      note: 'Station network, sheltered places and fare tables bundled with the app.' },
  ];
}

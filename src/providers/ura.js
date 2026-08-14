/**
 * 07 URA Space.
 *
 * Two-step auth: the AccessKey buys a daily Token, then every data call sends
 * both headers. The token is cached for the calendar day, since minting a new
 * one per request is both slow and rude.
 */

import { request } from '../http.js';
import { config } from '../config.js';

const BASE = 'https://eservice.ura.gov.sg/uraDataService';

let tokenCache = { value: null, day: null, failedAt: 0 };

export const hasKey = () => !!config.ura.accessKey;

const today = () => new Date().toISOString().slice(0, 10);

export async function getToken() {
  if (!hasKey()) throw Object.assign(new Error('URA needs URA_ACCESS_KEY (see .env.example)'), { status: 401 });
  if (tokenCache.value && tokenCache.day === today()) return tokenCache.value;
  if (Date.now() - tokenCache.failedAt < 5 * 60_000) throw new Error('URA token mint recently failed');

  try {
    const res = await request(`${BASE}/insertNewToken/v1`, {
      headers: { AccessKey: config.ura.accessKey, accept: 'application/json' },
      timeout: 20000, retries: 1,
    });
    const token = res?.Result || res?.result;
    if (!token) throw new Error(res?.Message || 'no token in URA response');
    tokenCache = { value: token, day: today(), failedAt: 0 };
    return token;
  } catch (err) {
    tokenCache = { value: null, day: null, failedAt: Date.now() };
    throw err;
  }
}

async function call(service, params = {}, ttl = 5 * 60_000) {
  const token = await getToken();
  const qs = new URLSearchParams({ service, ...params }).toString();
  return request(`${BASE}/invokeUraDS/v1?${qs}`, {
    ttl, retries: 1, timeout: 25000,
    headers: { AccessKey: config.ura.accessKey, Token: token, accept: 'application/json' },
  });
}

export const carParkAvailability = () => call('Car_Park_Availability', {}, 60_000);
export const carParkDetails = () => call('Car_Park_Details', {}, 12 * 60 * 60_000);

/** Private residential transactions arrive in four district batches. */
export async function residentialTransactions() {
  const batches = await Promise.all(
    [1, 2, 3, 4].map((batch) =>
      call('PMI_Resi_Transaction', { batch: String(batch) }, 12 * 60 * 60_000).catch(() => null)
    )
  );
  const merged = [];
  for (const b of batches) if (b?.Result) merged.push(...b.Result);
  return { count: merged.length, batchesOk: batches.filter(Boolean).length, projects: merged };
}

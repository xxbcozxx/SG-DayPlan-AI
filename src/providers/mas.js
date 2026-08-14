/**
 * 06 MAS — exchange rates and SORA.
 *
 * Powers the currency switcher. Without MAS_KEY_ID the app falls back to the
 * static reference table in data/currency.js and labels the rate as such,
 * rather than presenting a stale number as today's rate.
 */

import { request } from '../http.js';
import { config } from '../config.js';
import { ratesFromMas, STATIC_RATES } from '../data/currency.js';

const BASE = 'https://eservices.mas.gov.sg/apimg-gw/server';
const FX = `${BASE}/monthly_statistical_bulletin_non610ora/exchange_rates_end_of_period_daily/views/exchange_rates_end_of_period_daily`;
const SORA = `${BASE}/monthly_statistical_bulletin_non610mssql/domestic_interest_rates_daily/views/domestic_interest_rates_daily`;

export const hasKey = () => !!config.mas.keyId;

function headers() {
  if (!hasKey()) {
    const err = new Error('MAS needs MAS_KEY_ID (see .env.example)');
    err.status = 401;
    throw err;
  }
  return { KeyId: config.mas.keyId, accept: 'application/json' };
}

export async function exchangeRatesRaw({ limit = 1 } = {}) {
  const res = await request(`${FX}?limit=${limit}&sort_by=end_of_day%20desc`, {
    ttl: 30 * 60_000, headers: headers(), retries: 1, timeout: 15000,
  });
  return res?.elements || res?.result?.records || [];
}

export async function soraRaw({ limit = 5 } = {}) {
  const res = await request(`${SORA}?limit=${limit}&sort_by=end_of_day%20desc`, {
    ttl: 60 * 60_000, headers: headers(), retries: 1, timeout: 15000,
  });
  return res?.elements || res?.result?.records || [];
}

/**
 * Always resolves. Returns live MAS rates when possible, otherwise the static
 * table with `live: false` so the UI can say which one it is showing.
 */
export async function rates() {
  if (!hasKey()) {
    return { live: false, asOf: null, rates: STATIC_RATES, note: 'Static reference rates — set MAS_KEY_ID for live MAS rates.' };
  }
  try {
    const rows = await exchangeRatesRaw({ limit: 1 });
    const row = rows[0];
    const parsed = ratesFromMas(row);
    if (!parsed) throw new Error('no usable rate fields in MAS response');
    return { live: true, asOf: row.end_of_day || row.preliminary || null, rates: parsed, note: 'Live MAS end-of-day rates.' };
  } catch (err) {
    return { live: false, asOf: null, rates: STATIC_RATES, note: `MAS unavailable (${err.message}) — using static reference rates.` };
  }
}

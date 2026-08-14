/**
 * Currency. SGD is the base — everything in the planner is priced in SGD and
 * converted at display time.
 *
 * Live rates come from MAS when MAS_KEY_ID is set. Without it these static
 * reference rates are used, and the UI says so rather than passing a stale
 * number off as today's rate.
 */

export const BASE = 'SGD';

// code -> units of that currency per 1 SGD
export const STATIC_RATES = {
  SGD: 1,
  USD: 0.78, EUR: 0.69, GBP: 0.59, JPY: 115.0, AUD: 1.18, CAD: 1.06,
  CHF: 0.63, NZD: 1.29, CNY: 5.6, HKD: 6.05, TWD: 24.5, KRW: 1050,
  MYR: 3.3, IDR: 12500, THB: 25.5, PHP: 44.0, VND: 19500, INR: 66.0,
  AED: 2.86, SAR: 2.93, QAR: 2.84,
};

export const CURRENCIES = {
  SGD: { name: 'Singapore Dollar', symbol: 'S$', decimals: 2 },
  USD: { name: 'US Dollar', symbol: '$', decimals: 2 },
  EUR: { name: 'Euro', symbol: '€', decimals: 2 },
  GBP: { name: 'British Pound', symbol: '£', decimals: 2 },
  JPY: { name: 'Japanese Yen', symbol: '¥', decimals: 0 },
  AUD: { name: 'Australian Dollar', symbol: 'A$', decimals: 2 },
  CAD: { name: 'Canadian Dollar', symbol: 'C$', decimals: 2 },
  CHF: { name: 'Swiss Franc', symbol: 'CHF', decimals: 2 },
  NZD: { name: 'New Zealand Dollar', symbol: 'NZ$', decimals: 2 },
  CNY: { name: 'Chinese Yuan', symbol: '¥', decimals: 2 },
  HKD: { name: 'Hong Kong Dollar', symbol: 'HK$', decimals: 2 },
  TWD: { name: 'New Taiwan Dollar', symbol: 'NT$', decimals: 0 },
  KRW: { name: 'Korean Won', symbol: '₩', decimals: 0 },
  MYR: { name: 'Malaysian Ringgit', symbol: 'RM', decimals: 2 },
  IDR: { name: 'Indonesian Rupiah', symbol: 'Rp', decimals: 0 },
  THB: { name: 'Thai Baht', symbol: '฿', decimals: 2 },
  PHP: { name: 'Philippine Peso', symbol: '₱', decimals: 2 },
  VND: { name: 'Vietnamese Dong', symbol: '₫', decimals: 0 },
  INR: { name: 'Indian Rupee', symbol: '₹', decimals: 2 },
  AED: { name: 'UAE Dirham', symbol: 'AED', decimals: 2 },
  SAR: { name: 'Saudi Riyal', symbol: 'SAR', decimals: 2 },
  QAR: { name: 'Qatari Riyal', symbol: 'QAR', decimals: 2 },
};

/**
 * MAS publishes rates as SGD per unit of foreign currency (and per 100 units
 * for the smaller-denomination ones). Invert to get "per 1 SGD".
 */
export function ratesFromMas(row) {
  if (!row) return null;
  const out = { SGD: 1 };
  for (const [field, raw] of Object.entries(row)) {
    const m = /^([a-z]{3})_sgd(_100)?$/.exec(field);
    if (!m) continue;
    const code = m[1].toUpperCase();
    const per = m[2] ? 100 : 1;
    const sgdPerUnit = Number(raw) / per;
    if (!Number.isFinite(sgdPerUnit) || sgdPerUnit <= 0) continue;
    out[code] = 1 / sgdPerUnit;
  }
  return Object.keys(out).length > 1 ? out : null;
}

export function convert(amountSGD, code, rates) {
  const rate = (rates && rates[code]) ?? STATIC_RATES[code] ?? 1;
  return amountSGD * rate;
}

export function format(amountSGD, code = 'SGD', rates = null) {
  const meta = CURRENCIES[code] || { symbol: code + ' ', decimals: 2 };
  const value = convert(amountSGD, code, rates);
  const fixed = value.toFixed(meta.decimals);
  const withSeparators = fixed.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sep = /[A-Z]{3}$/.test(meta.symbol.trim()) ? ' ' : '';
  return `${meta.symbol}${sep}${withSeparators}`;
}

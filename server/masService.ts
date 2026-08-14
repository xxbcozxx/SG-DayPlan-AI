/**
 * Monetary Authority of Singapore (MAS) API Service
 * - Daily SGD Exchange rates (End of Period)
 * - Domestic Interest Rates (Daily SORA + compounded averages)
 */

const MAS_EXCHANGE_RATES_URL =
  'https://eservices.mas.gov.sg/apimg-gw/server/monthly_statistical_bulletin_non610ora/exchange_rates_end_of_period_daily/views/exchange_rates_end_of_period_daily';

const MAS_INTEREST_RATES_URL =
  'https://eservices.mas.gov.sg/apimg-gw/server/monthly_statistical_bulletin_non610mssql/domestic_interest_rates_daily/views/domestic_interest_rates_daily';

async function fetchMas<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Singapore-AI-DayPlanner/1.0',
      },
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      console.warn(`[MasService] Status ${res.status} for ${url}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn(`[MasService] Error fetching ${url}:`, err);
    return null;
  }
}

export const masService = {
  // 1. Daily SGD exchange rates (USD, EUR, GBP, JPY, MYR, CNY, AUD, etc.)
  async getDailyExchangeRates() {
    return fetchMas(MAS_EXCHANGE_RATES_URL);
  },

  // 2. Daily SORA + compounded 1M/3M/6M averages
  async getDomesticInterestRates() {
    return fetchMas(MAS_INTEREST_RATES_URL);
  },
};

/**
 * Urban Redevelopment Authority (URA) Data Service
 * - insertNewToken / invokeUraDS
 */

const URA_BASE = 'https://eservice.ura.gov.sg/uraDataService';

let dailyUraToken: string | null = null;
let tokenMintDate: string = '';

export const uraService = {
  // 1. Trade AccessKey for daily Token
  async getDailyToken(): Promise<string | null> {
    const accessKey = process.env.URA_ACCESS_KEY || process.env.URA_KEY_ID;
    if (!accessKey) {
      return null;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (dailyUraToken && tokenMintDate === todayStr) {
      return dailyUraToken;
    }

    try {
      const res = await fetch(`${URA_BASE}/insertNewToken/v1`, {
        headers: {
          'AccessKey': accessKey,
          'User-Agent': 'Singapore-AI-DayPlanner/1.0',
        },
      });

      if (res.ok) {
        const data = (await res.json()) as { Result?: string; Message?: string };
        if (data.Result) {
          dailyUraToken = data.Result;
          tokenMintDate = todayStr;
          return dailyUraToken;
        }
      }
    } catch (err) {
      console.warn('[UraService] Failed to fetch daily URA token:', err);
    }
    return dailyUraToken;
  },

  // 2. Invoke URA service endpoint
  async invokeService(serviceName: string, batch: number = 1) {
    const accessKey = process.env.URA_ACCESS_KEY || process.env.URA_KEY_ID;
    const token = await this.getDailyToken();

    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'User-Agent': 'Singapore-AI-DayPlanner/1.0',
    };
    if (accessKey) headers['AccessKey'] = accessKey;
    if (token) headers['Token'] = token;

    const url = `${URA_BASE}/invokeUraDS/v1?service=${encodeURIComponent(serviceName)}&batch=${batch}`;
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn(`[UraService] Error invoking ${serviceName}:`, err);
    }
    return null;
  },

  // Private residential transactions (batches 1-4)
  async getPrivateResidentialTransactions(batch: number = 1) {
    return this.invokeService('PMI_Resi_Transaction', batch);
  },

  // Live carpark lots & details
  async getCarparkAvailability() {
    return this.invokeService('Car_Park_Availability');
  },

  async getCarparkDetails() {
    return this.invokeService('Car_Park_Details');
  },
};

import { DayPlanRequest, DayPlanResponse, WeatherCondition, CurrencyRate } from '../types';

export const apiClient = {
  async planDay(request: DayPlanRequest): Promise<DayPlanResponse> {
    const res = await fetch('/api/plan-day', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!res.ok) {
      throw new Error(`Failed to plan day: ${res.statusText}`);
    }
    return res.json();
  },

  async getWeather(): Promise<{
    status: string;
    source: string;
    updatedAt: string;
    generalOutlook: string;
    stations: WeatherCondition[];
    live?: any;
  }> {
    const res = await fetch('/api/weather');
    return res.json();
  },

  async getTwoHourForecast(): Promise<any> {
    const res = await fetch('/api/weather/two-hr-forecast');
    return res.json();
  },

  async getAirTemperature(): Promise<any> {
    const res = await fetch('/api/weather/air-temperature');
    return res.json();
  },

  async getRainfall(): Promise<any> {
    const res = await fetch('/api/weather/rainfall');
    return res.json();
  },

  async getPsi(): Promise<any> {
    const res = await fetch('/api/weather/psi');
    return res.json();
  },

  async getLTA(): Promise<{
    status: string;
    source: string;
    mrtLines: Array<{ code: string; name: string; status: string; crowd: string; frequencyMin: number }>;
    trainAlerts: any[];
    busLoadLevel: string;
  }> {
    const res = await fetch('/api/lta');
    return res.json();
  },

  async getBusArrival(busStopCode: string = '83139', serviceNo?: string): Promise<any> {
    const url = `/api/lta/bus-arrival?BusStopCode=${encodeURIComponent(busStopCode)}${serviceNo ? `&ServiceNo=${encodeURIComponent(serviceNo)}` : ''}`;
    const res = await fetch(url);
    return res.json();
  },

  async getCarparkAvailability(): Promise<any> {
    const res = await fetch('/api/transport/carpark-availability');
    return res.json();
  },

  async getTaxiAvailability(): Promise<any> {
    const res = await fetch('/api/transport/taxi-availability');
    return res.json();
  },

  async getHdbResaleTransactions(limit: number = 5, town?: string, flatType?: string): Promise<any> {
    let url = `/api/datasets/hdb-resale?limit=${limit}`;
    if (town) url += `&town=${encodeURIComponent(town)}`;
    if (flatType) url += `&flat_type=${encodeURIComponent(flatType)}`;
    const res = await fetch(url);
    return res.json();
  },

  async getOneMapSheltered(): Promise<{
    status: string;
    source: string;
    networks: Array<{ name: string; description: string; lengthMeters: number; walkTimeMin: number; dryRating: string }>;
    coverageCoveragePercent: number;
  }> {
    const res = await fetch('/api/onemap-sheltered');
    return res.json();
  },

  async searchOneMap(searchVal: string): Promise<any> {
    const res = await fetch(`/api/onemap/search?searchVal=${encodeURIComponent(searchVal)}`);
    return res.json();
  },

  async getCurrencyRates(): Promise<{
    status: string;
    source: string;
    base: string;
    rates: CurrencyRate[];
  }> {
    const res = await fetch('/api/currency');
    return res.json();
  },

  async getSingStat(): Promise<any> {
    const res = await fetch('/api/singstat');
    return res.json();
  },

  async getSingStatTableData(tableId: string = 'M213751', limit: number = 6): Promise<any> {
    const res = await fetch(`/api/singstat/tabledata/${encodeURIComponent(tableId)}?limit=${limit}`);
    return res.json();
  },

  async getUraSpaces(): Promise<any> {
    const res = await fetch('/api/ura-spaces');
    return res.json();
  },
};

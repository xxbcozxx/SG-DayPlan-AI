/**
 * Singapore Weather & Environment Service
 * data.gov.sg v2 host keyless live APIs
 */

const WEATHER_V2_BASE = 'https://api-open.data.gov.sg/v2/real-time/api';

async function fetchGovWeather<T>(endpoint: string): Promise<T | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${WEATHER_V2_BASE}/${endpoint}`, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Singapore-AI-DayPlanner/1.0',
      },
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      console.warn(`[WeatherService] Endpoint ${endpoint} returned ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn(`[WeatherService] Fetch failed for ${endpoint}:`, err);
    return null;
  }
}

export const weatherService = {
  // 1. Two-hour weather forecast
  async getTwoHourForecast() {
    return fetchGovWeather('two-hr-forecast');
  },

  // 2. Twenty-four-hour weather forecast
  async getTwentyFourHourForecast() {
    return fetchGovWeather('twenty-four-hr-forecast');
  },

  // 3. Four-day outlook
  async getFourDayOutlook() {
    return fetchGovWeather('four-day-outlook');
  },

  // 4. Air temperature
  async getAirTemperature() {
    return fetchGovWeather('air-temperature');
  },

  // 5. Rainfall telemetry
  async getRainfall() {
    return fetchGovWeather('rainfall');
  },

  // 6. PSI (Pollutant Standards Index)
  async getPsi() {
    return fetchGovWeather('psi');
  },

  // 7. PM2.5 particulate levels
  async getPm25() {
    return fetchGovWeather('pm25');
  },

  // 8. UV Index
  async getUv() {
    return fetchGovWeather('uv');
  },

  // 9. Relative humidity
  async getRelativeHumidity() {
    return fetchGovWeather('relative-humidity');
  },

  // 10. Wind speed
  async getWindSpeed() {
    return fetchGovWeather('wind-speed');
  },

  // Aggregated live overview for AI prompt grounding and live badges
  async getLiveSummary() {
    const [twoHr, temp, rainfall, psi] = await Promise.all([
      this.getTwoHourForecast(),
      this.getAirTemperature(),
      this.getRainfall(),
      this.getPsi(),
    ]);

    return {
      timestamp: new Date().toISOString(),
      twoHrForecast: twoHr,
      airTemperature: temp,
      rainfall: rainfall,
      psi: psi,
    };
  }
};

/**
 * Singapore Housing & Public Data Service
 * - HDB Resale transactions (Jan 2017 onwards datastore)
 * - Dataset metadata endpoints
 */

const HDB_RESOURCE_ID = 'd_8b84c4ee58e3cfc0ece0d773c8ca6abc';
const DATA_GOV_ACTION_BASE = 'https://data.gov.sg/api/action/datastore_search';
const DATASET_METADATA_BASE = 'https://api-production.data.gov.sg/v2/public/api/datasets';

async function fetchJson<T>(url: string): Promise<T | null> {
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
      console.warn(`[HousingGovService] Status ${res.status} for ${url}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn(`[HousingGovService] Error fetching ${url}:`, err);
    return null;
  }
}

export const housingGovService = {
  // 1. Fetch HDB Resale transactions (with optional limit and filters)
  async getHdbResaleTransactions(limit: number = 5, filters?: Record<string, string>) {
    let url = `${DATA_GOV_ACTION_BASE}?resource_id=${HDB_RESOURCE_ID}&limit=${limit}`;
    if (filters && Object.keys(filters).length > 0) {
      url += `&filters=${encodeURIComponent(JSON.stringify(filters))}`;
    }
    return fetchJson(url);
  },

  // 2. Fetch HDB Resale Filtered for Tampines 4-Room flats (or custom town/type)
  async getFilteredHdbTransactions(town: string = 'TAMPINES', flatType: string = '4 ROOM', limit: number = 5) {
    const filters = {
      town: town.toUpperCase(),
      flat_type: flatType.toUpperCase(),
    };
    return this.getHdbResaleTransactions(limit, filters);
  },

  // 3. Fetch Dataset metadata (fields, types, description)
  async getHdbDatasetMetadata() {
    const url = `${DATASET_METADATA_BASE}/${HDB_RESOURCE_ID}/metadata`;
    return fetchJson(url);
  },
};

/**
 * Singapore Department of Statistics (SingStat) TableBuilder Service
 */

const SINGSTAT_BASE = 'https://tablebuilder.singstat.gov.sg/api/table';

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
      console.warn(`[SingStatService] Status ${res.status} for ${url}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn(`[SingStatService] Error fetching ${url}:`, err);
    return null;
  }
}

export const singstatService = {
  // 1. Find Table ID (searchOption: all | title | variable)
  async findTableId(keyword: string = 'consumer price index', searchOption: 'all' | 'title' | 'variable' = 'title') {
    const url = `${SINGSTAT_BASE}/resourceid?keyword=${encodeURIComponent(keyword)}&searchOption=${encodeURIComponent(searchOption)}`;
    return fetchJson(url);
  },

  // 2. Read table metadata
  async getTableMetadata(tableId: string = 'M213751') {
    const url = `${SINGSTAT_BASE}/metadata/${encodeURIComponent(tableId)}`;
    return fetchJson(url);
  },

  // 3. Pull table data rows (e.g. M213751 CPI or M015021 GDP, M810001 population)
  async getTableData(
    tableId: string = 'M213751',
    options?: { limit?: number; seriesNoORrowNo?: string | number; timeFilter?: string }
  ) {
    let url = `${SINGSTAT_BASE}/tabledata/${encodeURIComponent(tableId)}`;
    const params = new URLSearchParams();
    if (options?.limit) params.append('limit', String(options.limit));
    if (options?.seriesNoORrowNo !== undefined) params.append('seriesNoORrowNo', String(options.seriesNoORrowNo));
    if (options?.timeFilter) params.append('timeFilter', options.timeFilter);

    const queryString = params.toString();
    if (queryString) url += `?${queryString}`;

    return fetchJson(url);
  },
};

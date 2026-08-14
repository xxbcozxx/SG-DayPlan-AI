/**
 * One fetch helper for every outbound call: timeout, retry with backoff,
 * a TTL cache and a per-host rate limiter.
 *
 * The rate limiter exists because OneMap's keyless search returns HTTP 429
 * the moment requests are fired back to back — spacing them out is the
 * difference between search working and search failing.
 */

const cache = new Map(); // key -> { expires, value }
const inflight = new Map(); // key -> Promise (collapses duplicate concurrent calls)
const hostQueues = new Map(); // host -> { last: ms, chain: Promise }

const HOST_MIN_GAP_MS = {
  'www.onemap.gov.sg': 900,
  'tablebuilder.singstat.gov.sg': 400,
  'datamall2.mytransport.sg': 200,
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Serialise calls per host so we never burst past a provider's limiter. */
function paced(host, fn) {
  const gap = HOST_MIN_GAP_MS[host] || 0;
  if (!gap) return fn();
  const q = hostQueues.get(host) || { last: 0, chain: Promise.resolve() };
  const run = q.chain.then(async () => {
    const wait = q.last + gap - Date.now();
    if (wait > 0) await sleep(wait);
    q.last = Date.now();
    return fn();
  });
  // Keep the chain alive even when a call rejects.
  q.chain = run.catch(() => {});
  hostQueues.set(host, q);
  return run;
}

export function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expires < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

export function cacheSet(key, value, ttlMs) {
  cache.set(key, { value, expires: Date.now() + ttlMs });
  if (cache.size > 500) {
    for (const [k, v] of cache) if (v.expires < Date.now()) cache.delete(k);
  }
  return value;
}

export function cacheStats() {
  let live = 0;
  for (const v of cache.values()) if (v.expires >= Date.now()) live++;
  return { entries: cache.size, live };
}

/**
 * @param {string} url
 * @param {object} opts
 * @param {number} opts.ttl      cache lifetime in ms (0 = no cache)
 * @param {number} opts.timeout  ms before abort
 * @param {number} opts.retries  extra attempts on 429/5xx/network error
 * @param {'json'|'text'} opts.as
 */
export async function request(url, opts = {}) {
  const {
    ttl = 0,
    timeout = 12000,
    retries = 1,
    as = 'json',
    method = 'GET',
    headers = {},
    body,
    cacheKey,
  } = opts;

  const key = cacheKey || `${method} ${url} ${body ? JSON.stringify(body).slice(0, 200) : ''}`;
  if (ttl > 0) {
    const hit = cacheGet(key);
    if (hit !== undefined) return hit;
    const pending = inflight.get(key);
    if (pending) return pending;
  }

  const host = (() => {
    try {
      return new URL(url).host;
    } catch {
      return '';
    }
  })();

  const attempt = async () => {
    let lastErr;
    for (let i = 0; i <= retries; i++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      try {
        const res = await paced(host, () =>
          fetch(url, {
            method,
            headers: { accept: 'application/json', 'user-agent': 'SG-DayPlan-AI/1.0', ...headers },
            body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
            signal: ctrl.signal,
          })
        );
        clearTimeout(timer);

        if (res.status === 429 || res.status >= 500) {
          lastErr = new Error(`HTTP ${res.status} from ${host}`);
          lastErr.status = res.status;
          if (i < retries) {
            await sleep(600 * Math.pow(2, i));
            continue;
          }
          throw lastErr;
        }
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          const err = new Error(`HTTP ${res.status} from ${host}`);
          err.status = res.status;
          err.bodyText = text.slice(0, 400);
          throw err; // 4xx: retrying will not help
        }

        const value = as === 'text' ? await res.text() : await res.json();
        if (ttl > 0) cacheSet(key, value, ttl);
        return value;
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        const retryable = err.name === 'AbortError' || err.status === 429 || (err.status || 0) >= 500 || !err.status;
        if (!retryable || i === retries) throw err;
        await sleep(600 * Math.pow(2, i));
      }
    }
    throw lastErr;
  };

  const p = attempt().finally(() => inflight.delete(key));
  if (ttl > 0) inflight.set(key, p);
  return p;
}

/**
 * Never let one dead provider take down a page. Returns a tagged result
 * instead of throwing, so callers can render "unavailable" per panel.
 */
export async function settle(label, promise) {
  try {
    return { ok: true, label, data: await promise };
  } catch (err) {
    return { ok: false, label, error: err.message || String(err), status: err.status || null };
  }
}

# SG DayPlan AI

Weather-aware day planning for getting around Singapore **on public transport and on foot**.

You give it a start, a destination and optionally a budget. It reads the rain nowcast
along your actual route, scores every candidate journey on how long you spend out from
under cover, and counter-suggests a drier one — but only when the detour is worth it.

```bash
node server.js
# http://localhost:8787
```

No dependencies. No build step. Node 20+.

---

## The idea

Most routers optimise total minutes. In Singapore that is the wrong number. A 40-minute
journey that is four minutes of open pavement and thirty-six minutes of underground train
beats a 30-minute journey that is eighteen minutes of walking through a thunderstorm.

So the planner computes **exposure** — how many minutes you actually spend out in the
weather — and optimises a blend of time and exposure.

### The detour guard

The obvious failure mode of a weather-aware router is proposing a 45-minute detour to
avoid getting wet on a 10-minute walk. Three independent tests must all pass before an
alternative is ever recommended:

| Test | Rule |
|---|---|
| **Proportion** | Extra time ≤ max(6 min, 50% of the journey), capped at 20 min absolute |
| **Worth it** | Must remove ≥ 3 min of expected wet walking, and ≥ ⅓ of what you started with |
| **Exchange rate** | Never more than 2.5 min of extra travel per minute of rain avoided |

A 10-minute walk therefore gets **at most 6 extra minutes**. The 45-minute detour is
rejected before anything else is considered.

Rejected alternatives are still shown, with the reason. Seeing *why* an option was
discarded is more trustworthy than never seeing it.

Waiting is judged separately and more generously — a Singapore shower usually passes in
about 20 minutes, and sitting one out in a mall is often the correct answer. It must
still clear ≥ 60% of the exposure and never exceeds 40 minutes.

Run `node scripts/test-engine.js` to see all of this asserted (40 checks, including the
45-minute-detour case under synthetic storm conditions).

---

## Architecture

```
server.js              zero-dependency HTTP server; the only place keys are touched
src/
  config.js            .env loader + capability registry
  http.js              fetch with timeout, retry, TTL cache, per-host rate limiting
  providers/           one module per external API, each degrading independently
  data/
    rail-network.js    the full MRT/LRT graph — stations, lines, underground flags
    places.js          ~130 place gazetteer with indoor flags and spend bands
    fares.js           distance-based fare table
    currency.js        MAS parsing + static fallback rates
  engine/
    resolve.js         text -> point (gazetteer -> stations -> OneMap)
    router.js          Dijkstra over (station, line) states + alternative generation
    weather.js         NEA feeds -> per-point rain probability
    exposure.js        how much of a journey is actually in the weather
    guard.js           the detour rules above
    budget.js          fares, stop selection, currency
    planner.js         orchestrator — every number is computed here
    narrative.js       Gemini brief + deterministic fallback
public/                index (planner) · plan (results) · data (01–09) · community
```

**Results open in a new tab.** The planner form never navigates, so a half-filled form is
never lost. The results tab reads its own query string and calls the API itself, so it can
be refreshed, bookmarked or shared on its own.

---

## Data sources

The app is built so that **no key is required to produce a plan**. The rail graph,
gazetteer and fare tables are bundled; weather is keyless. Every key below upgrades one
part of the app and nothing else.

| # | Source | Keyless? | What it adds |
|---|---|---|---|
| 01 | data.gov.sg v2 real-time | ✅ | Forecasts, rainfall, PSI, PM2.5, UV, humidity, wind, temperature |
| 02 | data.gov.sg v1 + datastore | ✅ | Carpark + taxi availability, HDB resale + metadata |
| 03 | SingStat TableBuilder | ✅ | CPI / GDP / population for cost context |
| 04 | LTA DataMall | `LTA_ACCOUNT_KEY` | Live bus arrivals, train alerts, incidents |
| 05 | OneMap | partial | Search + tiles keyless; credentials add official routing |
| 06 | MAS | `MAS_KEY_ID` | Live SGD exchange rates (else a static table, labelled as such) |
| 07 | URA Space | `URA_ACCESS_KEY` | Carpark availability and rates |
| 08 | Google Gemini | `GEMINI_API_KEY` | Writes the brief (else a deterministic one) |
| 09 | Bundled data | ✅ | Rail graph, gazetteer, fare tables |

The `/data.html` page shows all nine live, with the raw response behind each panel, so any
claim on a plan can be traced to the feed it came from.

### Gemini's role

Gemini writes prose and nothing else. Route choice, times, fares, exposure and the detour
verdict are all computed before it is called, and it is instructed to use those numbers
rather than invent its own. Without a key, a deterministic brief built from the same
numbers is used — the page is never empty. The key is sent server-side as the
`x-goog-api-key` header, never as a query string, and never reaches the browser.

---

## Setup

```bash
cp .env.example .env
```

Fill in whichever keys you have. All of them are optional. Restart after editing.

### Known key status at time of writing

- **LTA DataMall** — the AccountKey used during development returned `HTTP 401` on every
  endpoint, so it was not baked in. Register at https://datamall.lta.gov.sg for a working
  one. Routing is unaffected; the bundled rail graph does not depend on DataMall.
- **OneMap** — search and map tiles work unauthenticated but rate-limit aggressively, so
  responses are cached and paced. Routing returns `401` without credentials, which is why
  the bundled engine is primary rather than a fallback.

---

## Caveats

- Travel times use per-line average speeds plus dwell and transfer penalties. They are
  good to a couple of minutes, not to the second.
- Fares are the adult card distance table and are labelled "est." throughout. LTA revises
  them periodically.
- The sheltering model is an estimate from station types and nearby indoor places. Real
  covered-linkway coverage is better in some places and worse in others — corrections are
  welcome on the Community page.
- Bus routing is not modelled. Adding a DataMall key gives live bus arrivals, but journey
  planning is rail + walking only.

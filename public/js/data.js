/* The 01–09 data panels.
   Each panel shows what the planner actually uses from that source, then the
   raw response underneath — so a claim on the plan page can always be traced
   back to the feed it came from. */

(function () {
  const panel = document.getElementById('panel');
  const tabs = document.getElementById('api-tabs');
  let caps = [];

  tabs.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-panel]');
    if (!link) return;
    e.preventDefault();
    select(link.dataset.panel);
  });

  const table = (rows) =>
    '<table class="plain"><tbody>' +
    rows.map(([k, v]) => `<tr><td style="color:var(--muted);width:38%">${esc(k)}</td><td>${v}</td></tr>`).join('') +
    '</tbody></table>';

  const raw = (label, data) =>
    `<details><summary>${esc(label)}</summary><pre class="raw">${esc(JSON.stringify(data, null, 2)).slice(0, 60000)}</pre></details>`;

  const failed = (r) => !r || r.ok === false;
  const unwrap = (r) => (r && r.ok ? r.data : null);

  const notReady = (title, note, envVar) =>
    `<div class="verdict"><strong>${esc(title)}</strong><span class="why">${esc(note)}` +
    (envVar ? ` Add <code class="num">${esc(envVar)}</code> to <code class="num">.env</code> and restart.` : '') +
    `</span></div>`;

  async function select(id) {
    for (const a of tabs.querySelectorAll('a')) a.classList.toggle('active', a.dataset.panel === id);
    panel.innerHTML = '<p class="loading">Loading</p>';
    try {
      await PANELS[id]();
    } catch (err) {
      panel.innerHTML = `<div class="error">${esc(err.message)}</div>`;
    }
  }

  const PANELS = {
    async overview() {
      const { capabilities, detourCapMinutes } = await api('/api/capabilities');
      caps = capabilities;
      const ready = caps.filter((c) => c.ready).length;
      document.getElementById('ready-count').textContent = `${ready} of ${caps.length} sources live`;

      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">00</span> Sources</p>
         <p class="lede" style="margin-top:-6px">Everything the planner reads, and what happens when a source is missing.
         Nothing here is required for the app to produce a plan — the routing engine, the rail network and the
         fare tables are bundled, so a plan is always possible.</p></section>
         <section><table class="plain"><thead><tr><th></th><th>Source</th><th>Endpoint host</th><th>Status</th><th>What it gives the plan</th></tr></thead><tbody>` +
        caps.map((c) => {
          const partial = c.keyless === 'partial' && c.upgraded === false;
          return `<tr>
            <td class="num" style="color:var(--faint)">${esc(c.num)}</td>
            <td><strong>${esc(c.label)}</strong></td>
            <td class="tiny num muted">${esc(c.source)}</td>
            <td>${statusDot(c.ready, partial)}${esc(c.ready ? (partial ? 'live, unauthenticated' : 'live') : c.rejected ? 'key rejected' : 'needs key')}
                ${c.ready ? '' : `<br><span class="tiny num muted">${esc(c.envVar || '')}</span>`}</td>
            <td class="small">${esc(c.note)}</td>
          </tr>`;
        }).join('') +
        `</tbody></table></section>
         <section><p class="eyebrow"><span class="idx">00</span> Detour policy</p>
         <p class="small muted">Absolute cap on any weather detour: <span class="num">${detourCapMinutes} minutes</span>.
         Configurable via <code class="num">DETOUR_ABS_CAP_MIN</code>.</p></section>`;
    },

    async 'realtime-sg'() {
      const d = await api('/api/weather/overview');
      const two = unwrap(d.twoHour);
      const forecasts = two?.items?.[0]?.forecasts || [];
      const wet = forecasts.filter((f) => /shower|rain|thunder/i.test(f.forecast));
      const temps = unwrap(d.airTemperature)?.readings?.[0]?.data || [];
      const psi = unwrap(d.psi)?.items?.[0]?.readings?.psi_twenty_four_hourly;
      const uv = unwrap(d.uv)?.records?.[0]?.index?.[0];
      const rainReadings = unwrap(d.rainfall)?.readings?.[0]?.data || [];
      const raining = rainReadings.filter((r) => r.value > 0);
      const gen = unwrap(d.twentyFourHour)?.records?.[0]?.general;

      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">01</span> Two-hour nowcast — the core signal</p>
         <p class="small muted" style="margin-top:-8px">${forecasts.length} areas, valid ${esc(two?.items?.[0]?.valid_period?.text || '—')}.
         The planner matches every point on your route to its own area rather than using one island-wide forecast.</p>` +
        table([
          ['Areas forecasting rain', wet.length ? `<strong>${wet.length}</strong> — ${esc(wet.map((f) => f.area).join(', '))}` : 'none'],
          ['Rain gauges reading above zero', `${raining.length} of ${rainReadings.length}` + (raining.length ? ` (max ${Math.max(...raining.map((r) => r.value))} mm/5min)` : '')],
          ['Air temperature', temps.length ? `${(temps.reduce((s, t) => s + t.value, 0) / temps.length).toFixed(1)}°C across ${temps.length} stations` : '—'],
          ['PSI (24h)', psi ? Object.entries(psi).map(([k, v]) => `${k} ${v}`).join(' · ') : '—'],
          ['UV index', uv ? `${uv.value} at ${new Date(uv.hour).toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit' })}` : '—'],
          ['24h outlook', gen ? `${esc(gen.forecast?.text)} · ${gen.temperature?.low}–${gen.temperature?.high}°C · wind ${esc(gen.wind?.direction || '')} ${gen.wind?.speed?.low}–${gen.wind?.speed?.high} km/h` : '—'],
        ]) +
        `</section><section><p class="eyebrow"><span class="idx">01</span> Area by area</p>` +
        `<table class="plain"><thead><tr><th>Area</th><th>Forecast</th></tr></thead><tbody>` +
        forecasts.map((f) => `<tr><td>${esc(f.area)}</td><td${/shower|rain|thunder/i.test(f.forecast) ? ' style="color:var(--red)"' : ''}>${esc(f.forecast)}</td></tr>`).join('') +
        `</tbody></table></section><section>` +
        Object.entries(d).map(([k, v]) => raw(`${k} — ${failed(v) ? 'FAILED: ' + esc(v?.error || '') : 'ok'}`, v)).join('') +
        `</section>`;
    },

    async datasets() {
      const d = await api('/api/datasets/overview?town=TAMPINES&flat_type=4%20ROOM');
      const cp = unwrap(d.carparks)?.items?.[0]?.carpark_data || [];
      const taxis = unwrap(d.taxis)?.features?.[0];
      const resale = unwrap(d.resale)?.result;
      const meta = unwrap(d.metadata);

      const lots = cp.reduce((s, c) => s + (c.carpark_info || []).reduce((a, i) => a + Number(i.lots_available || 0), 0), 0);

      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">02</span> v1 endpoints — bare responses, never migrated</p>` +
        table([
          ['HDB carparks reporting', `${cp.length} carparks · ${lots.toLocaleString()} lots free`],
          ['Taxis available', taxis ? `<strong>${taxis.properties.taxi_count.toLocaleString()}</strong> as of ${esc(taxis.properties.timestamp || '')}` : '—'],
        ]) +
        `</section><section><p class="eyebrow"><span class="idx">02</span> HDB resale — filtered to 4-room in Tampines</p>` +
        (resale
          ? `<p class="small muted" style="margin-top:-8px">${resale.total?.toLocaleString?.() || resale.total} matching records in the dataset.</p>
             <table class="plain"><thead><tr><th>Month</th><th>Block</th><th>Street</th><th>Storey</th><th>Area</th><th style="text-align:right">Price</th></tr></thead><tbody>` +
            resale.records.map((r) =>
              `<tr><td class="num">${esc(r.month)}</td><td class="num">${esc(r.block)}</td><td>${esc(r.street_name)}</td>` +
              `<td class="num tiny">${esc(r.storey_range)}</td><td class="num">${esc(r.floor_area_sqm)} m²</td>` +
              `<td class="n">S$${Number(r.resale_price).toLocaleString()}</td></tr>`).join('') +
            `</tbody></table>`
          : '<p class="small muted">Unavailable.</p>') +
        `</section><section><p class="eyebrow"><span class="idx">02</span> Dataset metadata</p>` +
        (meta ? `<p class="small muted" style="margin-top:-8px">Fields: ${esc((unwrap(d.resale)?.result?.fields || []).map((f) => `${f.id} (${f.type})`).join(', '))}</p>` : '') +
        raw('carpark-availability', d.carparks) + raw('taxi-availability', d.taxis) +
        raw('datastore_search', d.resale) + raw('dataset metadata', d.metadata) +
        `</section>`;
    },

    async singstat() {
      const d = await api('/api/singstat/overview');
      const found = unwrap(d.found)?.Data;
      const cpi = unwrap(d.cpi)?.Data;
      const rows = cpi?.row || [];

      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">03</span> Table search — searchOption is required</p>` +
        (found
          ? `<p class="small muted" style="margin-top:-8px">${found.total} tables match "${esc(d.keyword)}".</p>
             <table class="plain"><thead><tr><th>ID</th><th>Title</th><th>Type</th></tr></thead><tbody>` +
            found.records.slice(0, 8).map((r) => `<tr><td class="num">${esc(r.id)}</td><td>${esc(r.title)}</td><td class="tiny muted">${esc(r.tableType)}</td></tr>`).join('') +
            `</tbody></table>`
          : `<p class="small muted">Search unavailable: ${esc(d.found?.error || '')}</p>`) +
        `</section><section><p class="eyebrow"><span class="idx">03</span> CPI — cost-of-living context for the budget</p>` +
        (cpi
          ? `<p class="small muted" style="margin-top:-8px">${esc(cpi.title)} · last updated ${esc(cpi.dataLastUpdated || '')}</p>` +
            `<table class="plain"><thead><tr><th>Series</th>` +
            (rows[0]?.columns || []).slice(-6).map((c) => `<th style="text-align:right">${esc(c.key)}</th>`).join('') +
            `</tr></thead><tbody>` +
            rows.slice(0, 10).map((r) =>
              `<tr><td>${esc(r.rowText)}</td>` +
              (r.columns || []).slice(-6).map((c) => `<td class="n">${esc(c.value)}</td>`).join('') + `</tr>`).join('') +
            `</tbody></table>`
          : `<p class="small muted">CPI unavailable.</p>`) +
        `</section><section>` + raw('resourceid', d.found) + raw('metadata', d.metadata) + raw('CPI table', d.cpi) + raw('GDP table', d.gdp) + `</section>`;
    },

    async lta() {
      const d = await api('/api/lta/overview');
      if (!d.available) {
        panel.innerHTML =
          `<section>${notReady('LTA DataMall is not connected', d.reason, d.envVar)}
           <p class="small muted">Without it the planner loses live bus arrivals, train service alerts, traffic
           incidents and live carpark lots. Routing is unaffected — the bundled rail graph does not depend on DataMall.</p>
           <p class="small muted">Note: the key supplied during development returned <span class="num">HTTP 401</span> from every
           DataMall endpoint, so it was not baked in. Register at
           <a href="https://datamall.lta.gov.sg/" target="_blank" rel="noopener">datamall.lta.gov.sg</a> for a working one.</p></section>`;
        return;
      }
      const bus = unwrap(d.bus);
      const alerts = unwrap(d.alerts);
      const incidents = unwrap(d.incidents)?.value || [];
      const carparks = unwrap(d.carparks)?.value || [];

      panel.innerHTML =
        (d.keyRejected
          ? `<section><div class="verdict alert"><strong>DataMall rejected the AccountKey (HTTP 401)</strong>
             <span class="why">${esc(d.keyNote)} Confirm the key at
             <a href="https://datamall.lta.gov.sg/" target="_blank" rel="noopener">datamall.lta.gov.sg</a> — new accounts
             need email verification before the key answers, and keys are revoked after long periods of disuse.
             Everything else in the planner is unaffected.</span></div></section>`
          : '') +
        `<section><p class="eyebrow"><span class="idx">04</span> Next buses at stop ${esc(d.busStopCode)}</p>` +
        (bus?.services?.length
          ? `<table class="plain"><thead><tr><th>Service</th><th>Arrivals</th><th>Load</th></tr></thead><tbody>` +
            bus.services.map((s) =>
              `<tr><td class="num"><strong>${esc(s.service)}</strong></td>` +
              `<td class="num">${s.arrivals.map((a) => (a.minutes === 0 ? 'Arr' : `${a.minutes}′`)).join(' · ') || '—'}</td>` +
              `<td class="tiny muted">${esc(s.arrivals[0]?.load || '')}</td></tr>`).join('') +
            `</tbody></table>`
          : '<p class="small muted">No services reporting.</p>') +
        `</section><section><p class="eyebrow"><span class="idx">04</span> Network status</p>` +
        table([
          ['Train service alerts', alerts ? (alerts.value?.Status === 1 || alerts.value?.[0]?.Status === 1 ? 'Normal service on all lines' : 'Disruption reported — see raw') : '—'],
          ['Traffic incidents', `${incidents.length} active`],
          ['Carparks reporting', `${carparks.length}`],
        ]) +
        (incidents.length
          ? `<table class="plain" style="margin-top:16px"><thead><tr><th>Type</th><th>Message</th></tr></thead><tbody>` +
            incidents.slice(0, 12).map((i) => `<tr><td class="tiny">${esc(i.Type)}</td><td class="small">${esc(i.Message)}</td></tr>`).join('') +
            `</tbody></table>`
          : '') +
        `</section><section>` + Object.entries(d).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => raw(k, v)).join('') + `</section>`;
    },

    async onemap() {
      const [search, route, network] = await Promise.all([
        api('/api/onemap/search?q=raffles%20place'),
        api('/api/onemap/route?start=1.320981,103.844150&end=1.326762,103.8559&routeType=walk'),
        api('/api/network'),
      ]);

      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">05</span> Search — works without credentials</p>` +
        table([
          ['Credentials configured', search.credentials ? 'yes' : 'no — search still works, routing does not'],
          ['Results for "raffles place"', String(search.results.length)],
        ]) +
        `<table class="plain" style="margin-top:16px"><thead><tr><th>Name</th><th>Address</th><th style="text-align:right">Lat, Lng</th></tr></thead><tbody>` +
        search.results.slice(0, 8).map((r) =>
          `<tr><td>${esc(r.name)}</td><td class="small muted">${esc(r.address)}</td><td class="n tiny">${r.lat.toFixed(5)}, ${r.lng.toFixed(5)}</td></tr>`).join('') +
        `</tbody></table></section>` +
        `<section><p class="eyebrow"><span class="idx">05</span> Routing</p>` +
        (route.available
          ? `<p class="small muted">OneMap routing is live and used to cross-check the bundled engine.</p>${raw('route response', route.result)}`
          : notReady('OneMap routing is not connected', route.note, 'ONEMAP_EMAIL / ONEMAP_PASSWORD')) +
        `<p class="small muted">The planner does not depend on it: journeys are computed on a bundled graph of
         <span class="num">${network.stationCount}</span> stations across <span class="num">${network.lines.length}</span> lines.</p>
         </section><section>` + raw('search response', search) + `</section>`;
    },

    async mas() {
      const d = await api('/api/mas/overview');
      const r = d.rates;
      const codes = Object.entries(r.rates).filter(([c]) => c !== 'SGD').slice(0, 24);

      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">06</span> Exchange rates</p>` +
        (d.hasKey ? '' : notReady('MAS is not connected', 'The currency switcher falls back to a static reference table, and says so in the UI.', 'MAS_KEY_ID')) +
        table([
          ['Source', r.live ? 'Live MAS end-of-period daily' : 'Static reference table'],
          ['As of', r.asOf || '—'],
          ['Note', esc(r.note)],
        ]) +
        `<table class="plain" style="margin-top:16px"><thead><tr><th>Currency</th><th style="text-align:right">Per S$1</th><th style="text-align:right">S$ per unit</th></tr></thead><tbody>` +
        codes.map(([code, rate]) =>
          `<tr><td class="num">${esc(code)}</td><td class="n">${rate.toFixed(rate > 100 ? 0 : 4)}</td><td class="n">${(1 / rate).toFixed(4)}</td></tr>`).join('') +
        `</tbody></table></section><section>` + raw('rates', d.rates) + raw('SORA', d.sora) + `</section>`;
    },

    async ura() {
      const d = await api('/api/ura/overview');
      if (!d.available) {
        panel.innerHTML =
          `<section>${notReady('URA Space is not connected', d.reason, d.envVar)}
           <p class="small muted">URA data covers carpark availability and rates in the central area, plus private
           residential transactions. None of it affects walking or public transport routing, which is what this
           planner optimises — so its absence changes nothing for the target user.</p>
           <p class="small muted">Auth is two-step when connected: the AccessKey buys a daily Token, and data calls send both headers.</p></section>`;
        return;
      }
      const avail = unwrap(d.availability)?.Result || [];
      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">07</span> URA carparks</p>` +
        table([['Carparks reporting', String(avail.length)]]) +
        `</section><section>` + raw('availability', d.availability) + raw('details', d.details) + `</section>`;
    },

    async gemini() {
      const d = await api('/api/gemini/status');
      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">08</span> Gemini</p>` +
        table([
          ['Configured', d.configured ? 'yes' : 'no'],
          ['Model', `<span class="num">${esc(d.model)}</span>`],
          ['Key handling', 'Server-side only, sent as the <span class="num">x-goog-api-key</span> header. Never a query string, never sent to the browser.'],
          ['Role in the plan', 'Writes the brief only. Times, fares, exposure and the detour verdict are computed before it is called.'],
          ['Without a key', 'A deterministic brief is generated from the same numbers, so the plan page is never empty.'],
        ]) +
        (d.configured ? '' : notReady('Gemini is not connected', d.note, 'GEMINI_API_KEY')) +
        `</section>`;
    },

    async 'google-data'() {
      const n = await api('/api/network');
      const p = await api('/api/places');
      const byKind = p.places.reduce((m, x) => ((m[x.kind] = (m[x.kind] || 0) + 1), m), {});

      panel.innerHTML =
        `<section><p class="eyebrow"><span class="idx">09</span> Bundled data — why the app never fully breaks</p>
         <p class="lede" style="margin-top:-6px">The rail graph, the gazetteer and the fare tables ship with the app.
         That is what keeps routing, geocoding fallback and fare estimates working when every external key is missing
         or every provider is rate-limiting.</p></section>
         <section><p class="eyebrow"><span class="idx">09</span> Rail network</p>` +
        `<table class="plain"><thead><tr><th>Line</th><th>Name</th><th style="text-align:right">Stations</th></tr></thead><tbody>` +
        n.lines.map((l) =>
          `<tr><td><span class="chip" style="background:${l.color}">${esc(l.short)}</span> <span class="num tiny muted">${esc(l.id)}</span></td>` +
          `<td>${esc(l.name)}</td><td class="n">${l.stations}</td></tr>`).join('') +
        `</tbody></table>
         <p class="small muted" style="margin-top:14px"><span class="num">${n.stationCount}</span> unique stations ·
         <span class="num">${n.stations.filter((s) => s.underground).length}</span> underground, which is what makes a
         walk end indoors rather than in the rain.</p>
         </section><section><p class="eyebrow"><span class="idx">09</span> Gazetteer</p>` +
        table([
          ['Places', `<span class="num">${p.places.length}</span>`],
          ['Indoor / shelterable', `<span class="num">${p.places.filter((x) => x.indoor).length}</span>`],
          ['By type', Object.entries(byKind).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')],
        ]) +
        `</section>`;
    },
  };

  select('overview');
})();

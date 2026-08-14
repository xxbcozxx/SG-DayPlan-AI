/* The results tab.
   Owns its own state: it reads the query string, calls the API itself, and can
   be refreshed or shared without touching the planner form in the other tab. */

(function () {
  const qs = new URLSearchParams(location.search);
  const currency = qs.get('currency') || 'SGD';
  let map, layerGroup;

  const $ = (id) => document.getElementById(id);

  if (!qs.get('from') || !qs.get('to')) {
    $('state').innerHTML = '<span class="error">No trip specified. <a href="/" style="color:var(--red)">Start from the planner</a>.</span>';
    $('state').classList.remove('loading');
    return;
  }

  load();

  async function load() {
    try {
      const plan = await api(`/api/plan?${qs.toString()}`);
      render(plan);
      fetchBrief(plan.id);
    } catch (err) {
      $('state').classList.remove('loading');
      $('state').innerHTML =
        `<div class="error"><strong>${esc(err.message)}</strong><br>` +
        `<span class="small muted">Check the spelling, or try a postal code or MRT station name.</span><br>` +
        `<a href="/" style="color:var(--red)" class="small">Back to the planner</a></div>`;
    }
  }

  // ------------------------------------------------------------------ render

  function render(plan) {
    $('state').hidden = true;
    $('plan').hidden = false;

    const r = plan.recommended;
    document.title = `${plan.origin.name} → ${plan.destination.name} — SG DayPlan AI`;
    $('route-title').textContent = `${plan.origin.name} → ${plan.destination.name}`;
    $('stamp').textContent = new Date(plan.generatedAt).toLocaleString('en-SG', {
      weekday: 'short', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short',
    });

    renderStats(plan, r);
    $('why').textContent = r.why;
    renderWarnings(plan);
    renderMap(plan);
    renderLegs(r);
    renderDecisions(plan);
    renderWait(plan);
    renderStops(plan);
    renderMoney(plan);
    renderConditions(plan);
    $('brief').textContent = plan.brief?.text || '';
    $('brief-source').textContent = plan.brief?.pending ? 'Writing a fuller brief…' : 'Written from the computed plan.';
    $('raw').textContent = JSON.stringify(plan, null, 2);

    $('replan').addEventListener('click', (e) => {
      e.preventDefault();
      location.reload();
    });
  }

  function renderStats(plan, r) {
    const stats = [
      ['Door to door', `${r.minutes}<small> min</small>`],
      ['On foot', `${Math.round(r.walkMinutes)}<small> min · ${r.walkMetres} m</small>`],
      ['Out in the open', `${Math.round(r.exposedMinutes)}<small> min</small>`],
      ['Expected wet walking', `${r.rainExposure}<small> min</small>`],
      ['Fare', `${money(plan.money.display.fare, currency)}<small> est.</small>`],
      [plan.money.budgetSGD != null ? 'Left from budget' : 'Cab would cost',
        plan.money.budgetSGD != null
          ? `${money(plan.money.display.remaining, currency)}`
          : `${money(plan.money.display.taxiCompare, currency)}<small> est.</small>`],
    ];
    $('stats').innerHTML = stats
      .map(([k, v]) => `<div class="stat"><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`)
      .join('');
  }

  function renderWarnings(plan) {
    const box = $('warnings');
    box.innerHTML = '';
    if (plan.liveTransport?.affectsRoute) {
      box.append(el('div', { class: 'verdict alert', html:
        `<strong>Service disruption on your route.</strong><span class="why">${esc(plan.liveTransport.message)}</span>` }));
    }
    for (const w of plan.warnings || []) {
      box.append(el('div', { class: 'verdict', html: `<span class="why">${esc(w)}</span>` }));
    }
  }

  // --------------------------------------------------------------------- map

  function renderMap(plan) {
    if (typeof L === 'undefined') {
      $('map').innerHTML = '<p class="small muted" style="padding:20px">Map library could not be loaded. The written route below is complete on its own.</p>';
      return;
    }

    map = L.map('map', { scrollWheelZoom: false, zoomControl: true });
    L.tileLayer('https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png', {
      minZoom: 11, maxZoom: 19,
      attribution: '<a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener">OneMap</a> · Map data © contributors, Singapore Land Authority',
    }).addTo(map);

    layerGroup = L.layerGroup().addTo(map);
    const bounds = [];
    const legend = new Map();

    for (const leg of plan.recommended.legs) {
      if (!leg.geometry?.length) continue;
      leg.geometry.forEach((p) => bounds.push(p));

      if (leg.mode === 'walk') {
        const wet = (leg.weather?.probability ?? 0) >= 0.5;
        L.polyline(leg.geometry, {
          color: wet ? '#c8102e' : '#6b7280',
          weight: 3, opacity: 0.9, dashArray: '3 6', lineCap: 'round',
        }).addTo(layerGroup).bindPopup(popupWalk(leg));
        legend.set(wet ? 'Walking, rain likely' : 'Walking, sheltered or dry',
          wet ? '#c8102e' : '#6b7280');
      } else if (leg.mode === 'rail') {
        L.polyline(leg.geometry, { color: leg.color, weight: 5, opacity: 0.95, lineCap: 'round' })
          .addTo(layerGroup)
          .bindPopup(`<strong>${esc(leg.lineShort)}</strong><br>${esc(leg.from)} → ${esc(leg.to)}<br>${leg.stops} stops · ${Math.round(leg.minutes)} min`);
        legend.set(leg.lineShort, leg.color);
        for (const [i, pt] of leg.geometry.entries()) {
          if (i === 0 || i === leg.geometry.length - 1) continue;
          L.circleMarker(pt, { radius: 2.5, color: leg.color, weight: 1, fillOpacity: 1 }).addTo(layerGroup);
        }
      }
    }

    endpoint(plan.origin, 'Start', false);
    endpoint(plan.destination, 'Destination', true);

    for (const s of plan.stops || []) {
      L.circleMarker([s.lat, s.lng], {
        radius: 6, color: '#c8102e', weight: 1.5, fillColor: '#fff', fillOpacity: 1,
      }).addTo(layerGroup).bindPopup(
        `<strong>${esc(s.name)}</strong><br>${esc(s.kindLabel)}${s.indoor ? ' · indoors' : ''}<br>` +
        `about ${money(s.typicalSGD, 'SGD')} · ${s.detourMetres} m off route`
      );
      bounds.push([s.lat, s.lng]);
    }

    const shelter = plan.waitOption?.shelter;
    if (shelter) {
      L.circleMarker([shelter.lat, shelter.lng], {
        radius: 7, color: '#0f7a4a', weight: 2, fillColor: '#fff', fillOpacity: 1,
      }).addTo(layerGroup).bindPopup(`<strong>Shelter: ${esc(shelter.name)}</strong><br>${shelter.metres} m away`);
      bounds.push([shelter.lat, shelter.lng]);
    }

    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });

    $('legend').innerHTML =
      [...legend.entries()].map(([k, c]) => `<span><i style="background:${c}"></i>${esc(k)}</span>`).join('') +
      (plan.stops?.length ? '<span><i style="background:#c8102e;height:6px;width:6px;border-radius:50%"></i>Suggested stop</span>' : '');

    function endpoint(place, label, filled) {
      L.circleMarker([place.lat, place.lng], {
        radius: 8, color: '#c8102e', weight: 2.5,
        fillColor: filled ? '#c8102e' : '#fff', fillOpacity: 1,
      }).addTo(layerGroup).bindPopup(
        `<strong>${esc(label)}: ${esc(place.name)}</strong>` +
        (place.weather ? `<br>${esc(place.weather.text)} (${esc(place.weather.area)})` : '')
      );
      bounds.push([place.lat, place.lng]);
    }

    function popupWalk(leg) {
      const w = leg.weather;
      return `<strong>Walk ${Math.round(leg.minutes)} min</strong> · ${leg.metres} m<br>` +
        (w ? `${esc(w.text)} in ${esc(w.area)} — ${Math.round(w.probability * 100)}% chance of rain<br>` : '') +
        `about ${leg.exposedMinutes} min out from under cover`;
    }
  }

  // ------------------------------------------------------------------- legs

  function renderLegs(r) {
    const list = $('legs');
    list.innerHTML = '';
    let clock = 0;

    for (const leg of r.legs) {
      const label = leg.mode === 'rail'
        ? `<span class="chip" style="background:${leg.color}">${esc(leg.lineShort)}</span> ${esc(leg.from)} → ${esc(leg.to)}`
        : esc(leg.text);

      const sub = [];
      if (leg.mode === 'rail') sub.push(`${leg.stops} stop${leg.stops === 1 ? '' : 's'}`);
      if (leg.mode === 'walk') {
        sub.push(`${leg.metres} m`);
        if (leg.weather) {
          sub.push(`${esc(leg.weather.text)} · ${Math.round(leg.weather.probability * 100)}% rain`);
          if (leg.weather.gaugeNote) sub.push(esc(leg.weather.gaugeNote));
        }
        if (leg.exposedMinutes > 0.5) sub.push(`${leg.exposedMinutes} min uncovered`);
      }

      list.append(el('li', { html:
        `<div class="t">+${Math.round(clock)}′</div>` +
        `<div class="rail"><span class="dot" ${leg.mode === 'rail' ? `style="border-color:${leg.color}"` : ''}></span><span class="line"></span></div>` +
        `<div class="body"><div class="head">${label}</div>${sub.length ? `<div class="sub">${sub.join(' · ')}</div>` : ''}</div>`
      }));
      clock += leg.minutes;
    }

    list.append(el('li', { html:
      `<div class="t">+${Math.round(clock)}′</div>` +
      `<div class="rail"><span class="dot" style="border-color:var(--red);background:var(--red)"></span></div>` +
      `<div class="body"><div class="head">Arrive</div></div>`
    }));
  }

  // -------------------------------------------------------------- decisions

  function renderDecisions(plan) {
    const box = $('decisions');
    box.innerHTML = '';

    box.append(el('div', { class: 'verdict accept', html:
      `<strong>Chosen: ${esc(plan.recommended.label || 'this route')} — ${plan.recommended.minutes} min</strong>` +
      `<span class="why">${esc(plan.recommended.exposureNote)}.</span>` }));

    for (const alt of plan.alternatives || []) {
      box.append(el('div', { class: 'verdict', html:
        `<strong>${esc(alt.label)} — ${alt.minutes} min</strong>` +
        `<span class="why">Also acceptable: ${esc(alt.verdict.reason)}.</span>` }));
    }

    for (const rej of plan.rejected || []) {
      box.append(el('div', { class: 'verdict reject', html:
        `<strong>${esc(rej.label)} — ${rej.minutes} min</strong>` +
        `<span class="why">Rejected: ${esc(rej.verdict.reason)}.</span>` }));
    }

    box.append(el('hr', { class: 'rule', style: 'margin:24px 0 18px' }));
    box.append(el('p', { class: 'small muted', style: 'margin:0' }, plan.guard.explanation));

    if (plan.liveTransport && !plan.liveTransport.available) {
      box.append(el('p', { class: 'tiny muted', style: 'margin-top:14px' }, plan.liveTransport.note));
    } else if (plan.liveTransport?.available && !plan.liveTransport.disrupted) {
      box.append(el('p', { class: 'tiny muted', style: 'margin-top:14px' }, 'LTA reports no train service disruptions right now.'));
    }
  }

  // ------------------------------------------------------------------- wait

  function renderWait(plan) {
    const w = plan.waitOption;
    if (!w) return;
    $('sec-wait').hidden = false;

    const shelter = w.shelter;
    $('wait').innerHTML =
      `<div class="verdict ${w.verdict.accepted ? 'accept' : 'reject'}">` +
      `<strong>${w.verdict.accepted ? `Wait about ${w.waitMinutes} min` : `Waiting is not worth it here`}</strong>` +
      `<span class="why">${esc(w.verdict.reason)}.` +
      (shelter ? ` Nearest cover: <strong>${esc(shelter.name)}</strong>, ${shelter.metres} m away.` : '') +
      (w.outlook?.minutesAway != null && w.outlook.dryFrom
        ? ` The ${esc(w.outlook.region)} outlook turns dry in about ${w.outlook.minutesAway} min.`
        : '') +
      `</span></div>`;
  }

  // ------------------------------------------------------------------ stops

  function renderStops(plan) {
    const box = $('stops');
    if (!plan.stops?.length) {
      box.innerHTML = '<p class="small muted">Nothing along this route fits the budget and the weather. The direct trip is the plan.</p>';
      return;
    }
    box.innerHTML =
      '<table class="plain"><thead><tr><th>Place</th><th>Type</th><th>Off route</th><th>Time there</th><th style="text-align:right">Typical spend</th></tr></thead><tbody>' +
      plan.stops.map((s) =>
        `<tr><td><strong>${esc(s.name)}</strong>${s.indoor ? ' <span class="chip-outline">INDOORS</span>' : ''}` +
        `<br><span class="tiny muted">near ${esc(s.mrt)}</span></td>` +
        `<td>${esc(s.kindLabel)}</td>` +
        `<td class="num">${s.detourMetres} m</td>` +
        `<td class="num">${s.dwellMinutes} min</td>` +
        `<td class="n">${money(convertDisplay(plan, s.typicalSGD), currency)}</td></tr>`
      ).join('') +
      '</tbody></table>';
  }

  // ------------------------------------------------------------------ money

  function renderMoney(plan) {
    const m = plan.money;
    const rows = [
      ['Fare (' + m.concession + ')', m.display.fare],
      ['Suggested stops', m.display.stops],
    ];
    let html = '<table class="plain"><tbody>' +
      rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${money(v, currency)}</td></tr>`).join('') +
      `<tr class="total"><td>Total</td><td class="n">${money(m.display.total, currency)}</td></tr>`;
    if (m.display.budget != null) {
      html += `<tr><td>Your budget</td><td class="n">${money(m.display.budget, currency)}</td></tr>` +
        `<tr><td style="color:${m.withinBudget ? 'var(--ok)' : 'var(--red)'}">` +
        `${m.withinBudget ? 'Left over' : 'Over budget by'}</td>` +
        `<td class="n" style="color:${m.withinBudget ? 'var(--ok)' : 'var(--red)'}">` +
        `${money(Math.abs(m.display.remaining), currency)}</td></tr>`;
    }
    html += '</tbody></table>';

    html += `<p class="tiny muted" style="margin-top:14px">${esc(m.note)}` +
      ` A cab for the same trip would be roughly ${money(m.display.taxiCompare, currency)}.` +
      `<br>${esc(plan.rates.note)}${plan.rates.asOf ? ` As of ${esc(plan.rates.asOf)}.` : ''}</p>`;

    $('money').innerHTML = html;
  }

  // ------------------------------------------------------------- conditions

  function renderConditions(plan) {
    const c = plan.conditions;
    const rows = [
      ['Right now', c.summary],
      ['At the start', `${plan.origin.weather?.text || '—'} (${plan.origin.weather?.area || '—'})`],
      ['At the destination', `${plan.destination.weather?.text || '—'} (${plan.destination.weather?.area || '—'})`],
      ['Nowcast window', c.validPeriod?.text || '—'],
      ['Temperature', c.tempC != null ? `${c.tempC}°C` : '—'],
      ['Humidity', c.humidity != null ? `${c.humidity}%` : '—'],
      ['Wind', c.windKmh != null ? `${c.windKmh} km/h` : '—'],
      ['UV index', c.uv ? String(c.uv.value) : '—'],
      ['Areas with rain forecast', c.wetAreas.length ? `${c.wetAreas.length} — ${c.wetAreas.slice(0, 6).join(', ')}${c.wetAreas.length > 6 ? '…' : ''}` : 'none'],
    ];
    const failed = Object.entries(c.sources).filter(([, v]) => v !== 'ok');
    $('conditions').innerHTML =
      '<table class="plain"><tbody>' +
      rows.map(([k, v]) => `<tr><td style="color:var(--muted);width:42%">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('') +
      '</tbody></table>' +
      (failed.length
        ? `<p class="tiny muted" style="margin-top:12px">Unavailable feeds: ${failed.map(([k]) => esc(k)).join(', ')}. The plan was built from the rest.</p>`
        : '<p class="tiny muted" style="margin-top:12px">All NEA feeds responded.</p>');
  }

  // ------------------------------------------------------------------ brief

  async function fetchBrief(id) {
    if (!id) return;
    try {
      const brief = await api(`/api/brief?id=${encodeURIComponent(id)}`);
      $('brief').textContent = brief.text;
      $('brief-source').textContent =
        brief.source === 'gemini'
          ? `Written by Google Gemini (${brief.model}) from the computed plan — it does not choose the route.`
          : `Written from the computed plan. ${brief.note || ''}`;
    } catch {
      $('brief-source').textContent = 'Written from the computed plan.';
    }
  }

  /** Stop prices come through in SGD; convert with the same ratio the server used. */
  function convertDisplay(plan, sgd) {
    if (currency === 'SGD' || !plan.money.stopsSGD) return sgd;
    const ratio = plan.money.display.stops / plan.money.stopsSGD;
    return sgd * (Number.isFinite(ratio) && ratio > 0 ? ratio : 1);
  }
})();

/* The planner form.
   Submitting opens the results in a NEW TAB. This page never navigates, so a
   half-filled form is never lost to a results screen. */

(function () {
  const form = document.getElementById('plan-form');
  const errorBox = document.getElementById('form-error');
  const go = document.getElementById('go');

  attachSuggest(document.getElementById('from'), document.getElementById('from-suggest'));
  attachSuggest(document.getElementById('to'), document.getElementById('to-suggest'));

  // Remember the last trip so a returning user is one keystroke from repeating it.
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem('sg-dayplan:last') || '{}'); } catch { return {}; }
  })();

  // --- Currency list ------------------------------------------------------
  (async () => {
    const sel = document.getElementById('currency');
    try {
      const { currencies, rates } = await api('/api/currencies');
      for (const c of currencies) {
        sel.append(el('option', { value: c.code }, `${c.code} — ${c.name}`));
      }
      sel.value = saved.currency || 'SGD';
      if (rates && !rates.live) {
        sel.parentElement.append(
          el('span', { class: 'tiny muted', style: 'display:block;margin-top:6px' },
            'Static reference rates — add MAS_KEY_ID for live conversion.')
        );
      }
    } catch {
      sel.append(el('option', { value: 'SGD' }, 'SGD — Singapore Dollar'));
    }
  })();

  // --- Live conditions strip ---------------------------------------------
  (async () => {
    const strip = document.getElementById('live-strip');
    try {
      const now = await api('/api/conditions/now');
      const wet = now.wetAreas.length;
      strip.textContent = [
        now.tempC != null ? `${now.tempC}°C` : null,
        now.humidity != null ? `${now.humidity}% RH` : null,
        now.uv ? `UV ${now.uv.value}` : null,
        wet ? `rain in ${wet} area${wet > 1 ? 's' : ''}` : 'no rain forecast',
      ].filter(Boolean).join('  ·  ');
      strip.classList.add('num');
    } catch {
      strip.textContent = 'live conditions unavailable';
    }
  })();

  // --- Which sources are live --------------------------------------------
  (async () => {
    const list = document.getElementById('cap-list');
    try {
      const { capabilities } = await api('/api/capabilities');
      list.innerHTML = '';
      for (const c of capabilities) {
        const partial = c.keyless === 'partial' && c.upgraded === false;
        list.append(
          el('div', { style: 'padding:3px 0', html:
            `${statusDot(c.ready, partial)}<span class="num" style="color:var(--faint);font-size:11px">${c.num}</span> ` +
            `<span style="color:var(--ink-2)">${esc(c.label)}</span> ` +
            `<span class="tiny">— ${esc(
              c.ready ? (partial ? 'live, unauthenticated' : 'live')
              : c.rejected ? 'key rejected'
              : `needs ${c.envVar}`
            )}</span>`
          })
        );
      }
    } catch {
      list.textContent = 'could not read source status';
    }
  })();

  // --- Restore last trip --------------------------------------------------
  if (saved.from) document.getElementById('from').value = saved.from;
  if (saved.to) document.getElementById('to').value = saved.to;
  if (saved.budget) document.getElementById('budget').value = saved.budget;
  if (saved.concession) document.getElementById('concession').value = saved.concession;
  if (saved.priority) {
    const radio = document.querySelector(`input[name="priority"][value="${saved.priority}"]`);
    if (radio) radio.checked = true;
  }

  // --- Submit -------------------------------------------------------------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBox.style.display = 'none';

    const data = {
      from: document.getElementById('from').value.trim(),
      to: document.getElementById('to').value.trim(),
      budget: document.getElementById('budget').value.trim(),
      currency: document.getElementById('currency').value,
      concession: document.getElementById('concession').value,
      priority: document.querySelector('input[name="priority"]:checked').value,
    };

    if (!data.from || !data.to) {
      errorBox.textContent = 'Both a starting point and a destination are needed.';
      errorBox.style.display = 'block';
      return;
    }
    if (data.from.toLowerCase() === data.to.toLowerCase()) {
      errorBox.textContent = 'Start and destination are the same place.';
      errorBox.style.display = 'block';
      return;
    }

    try { localStorage.setItem('sg-dayplan:last', JSON.stringify(data)); } catch { /* private mode */ }

    const params = new URLSearchParams({
      from: data.from, to: data.to, currency: data.currency,
      concession: data.concession, priority: data.priority,
    });
    if (data.budget) params.set('budget', data.budget);

    const opened = window.open(`/plan.html?${params}`, '_blank', 'noopener');
    if (!opened) {
      errorBox.innerHTML =
        `Your browser blocked the new tab. <a href="/plan.html?${params}" target="_blank" rel="noopener" style="color:var(--red)">Open the plan here</a>.`;
      errorBox.style.display = 'block';
      return;
    }

    go.textContent = 'Opened in a new tab ✓';
    setTimeout(() => { go.innerHTML = 'Plan the day <span class="arrow">→</span>'; }, 2600);
  });
})();

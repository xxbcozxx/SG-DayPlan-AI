/* Shared helpers. Kept deliberately small — no framework, no build step. */

const api = async (path, opts) => {
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({ error: `${res.status} ${res.statusText}` }));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
};

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const mins = (n) => `${Math.round(n)} min`;

const debounce = (fn, ms) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

const CURRENCY_SYMBOLS = {
  SGD: 'S$', USD: '$', EUR: '€', GBP: '£', JPY: '¥', AUD: 'A$', CAD: 'C$',
  CHF: 'CHF ', NZD: 'NZ$', CNY: '¥', HKD: 'HK$', TWD: 'NT$', KRW: '₩', MYR: 'RM',
  IDR: 'Rp', THB: '฿', PHP: '₱', VND: '₫', INR: '₹', AED: 'AED ',
  SAR: 'SAR ', QAR: 'QAR ',
};
const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'IDR', 'VND', 'TWD']);

function money(amount, code = 'SGD') {
  if (amount == null || !Number.isFinite(Number(amount))) return '—';
  const decimals = ZERO_DECIMAL.has(code) ? 0 : 2;
  const n = Number(amount).toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${CURRENCY_SYMBOLS[code] || code + ' '}${n}`;
}

/** Type-ahead wired to /api/suggest, with keyboard support. */
function attachSuggest(input, box, onPick) {
  let items = [];
  let cursor = -1;

  const close = () => {
    box.innerHTML = '';
    items = [];
    cursor = -1;
  };

  const render = () => {
    box.innerHTML = '';
    items.forEach((r, i) => {
      box.append(
        el('button', {
          type: 'button',
          role: 'option',
          'aria-selected': i === cursor ? 'true' : 'false',
          onclick: () => {
            input.value = r.name;
            onPick?.(r);
            close();
          },
        },
          el('span', { class: 's-name' }, r.name),
          el('span', { class: 's-meta' }, [r.address, r.source === 'gazetteer' ? null : r.source].filter(Boolean).join(' · '))
        )
      );
    });
  };

  const lookup = debounce(async () => {
    const q = input.value.trim();
    if (q.length < 2) return close();
    try {
      const { results } = await api(`/api/suggest?q=${encodeURIComponent(q)}`);
      items = results || [];
      cursor = -1;
      render();
    } catch {
      close();
    }
  }, 220);

  input.addEventListener('input', lookup);
  input.addEventListener('keydown', (e) => {
    if (!items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      cursor = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      render();
      box.children[cursor]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && cursor >= 0) {
      e.preventDefault();
      box.children[cursor].click();
    } else if (e.key === 'Escape') {
      close();
    }
  });
  input.addEventListener('blur', () => setTimeout(close, 160));
}

/** Status dot markup used on the planner and data pages. */
function statusDot(ready, partial) {
  return `<span class="dotstat ${ready ? (partial ? 'warn' : 'on') : 'off'}"></span>`;
}

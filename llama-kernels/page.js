import data from './data.json';

const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, text) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text !== undefined) n.textContent = text;
  return n;
};
const html = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

// Theme: shares the portfolio's setting.
const themeButton = $('theme');
const showTheme = () => {
  const dark = document.body.classList.contains('dark');
  themeButton.textContent = dark ? 'Light' : 'Dark';
  themeButton.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  themeButton.removeAttribute('aria-pressed');
};
themeButton.addEventListener('click', () => {
  const dark = document.body.classList.toggle('dark');
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* storage blocked */ }
  showTheme();
});
showTheme();

// Speed charts
const M = data.M;
const NAMES = { v3: 'v3 autotuned', v4: 'v4 Gluon', v5: 'v5 Gluon, TMA + wgmma', v1: 'v1 basic', v2: 'v2 reordered' };
const DASH = { v2: '2 5' };
const x2 = (v) => v.toFixed(2);

for (const k of Object.keys(NAMES)) {
  const s = el('svg', { width: 24, height: 10, 'aria-hidden': 'true' });
  s.append(el('line', { x1: 1, x2: 23, y1: 5, y2: 5, class: 'series', style: `stroke:var(--${k})`, 'stroke-dasharray': DASH[k] || 'none' }));
  $('legend').append(html('li', {}, s, NAMES[k]));
}

// The best win on each GPU: [kernel, index into M]
const LABELS = { h100: ['v4', 1], rtx4090: ['v3', 3] };

function chart(key) {
  const host = $(`plot-${key}`);
  const { speed } = data[key];
  const order = ['v1', 'v2', 'v5', 'v3', 'v4'].filter((k) => speed[k]);
  const tip = html('div', { className: 'tip' });

  const draw = () => {
    const W = host.clientWidth, H = 330, L = 52, R = 14, T = 14, B = 46;
    const x = (i) => L + 18 + (i * (W - L - R - 36)) / (M.length - 1);
    const y = (v) => T + ((1.2 - v) / 0.8) * (H - T - B);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'group', 'aria-label': `Speed against cuBLAS by batch size, ${key === 'h100' ? 'H100 NVL' : 'RTX 4090'}. The table below has every value.` });
    for (const v of [0.4, 0.6, 0.8, 1.2]) svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }));
    for (const v of [0.4, 0.6, 0.8, 1, 1.2]) svg.append(el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v.toFixed(1)));
    svg.append(el('line', { x1: L, x2: W - R, y1: y(1), y2: y(1), class: 'base' }));
    svg.append(el('text', { x: L - 8, y: y(1) - 11, 'text-anchor': 'end' }, 'cuBLAS'));
    M.forEach((m, i) => svg.append(el('text', { x: x(i), y: H - B + 20, 'text-anchor': 'middle' }, m)));
    svg.append(el('text', { x: (L + W - R) / 2, y: H - 6, 'text-anchor': 'middle' }, 'batch size M'));
    const cross = el('line', { y1: T, y2: H - B, class: 'cross' });
    svg.append(cross);
    for (const k of order) {
      svg.append(el('path', { class: 'series', style: `stroke:var(--${k})`, 'stroke-dasharray': DASH[k] || 'none', d: speed[k].map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.mid)}`).join('') }));
      if (k > 'v2') speed[k].forEach((p, i) => svg.append(el('circle', { cx: x(i), cy: y(p.mid), r: 5, class: 'dot', style: `fill:var(--${k})` })));
    }
    const [bk, bi] = LABELS[key];
    svg.append(el('text', { x: x(bi) + 10, y: y(speed[bk][bi].mid) - 6, class: 'strong' }, `${bk} ${x2(speed[bk][bi].mid)}`));

    const hide = () => { tip.style.visibility = cross.style.visibility = 'hidden'; };
    M.forEach((m, i) => {
      const half = (x(1) - x(0)) / 2;
      const rows = [...order].sort((a, b) => speed[b][i].mid - speed[a][i].mid);
      const range = (p) => (x2(p.min) === x2(p.max) ? '' : `${x2(p.min)}–${x2(p.max)}`);
      const hit = el('rect', { x: x(i) - half, y: T, width: half * 2, height: H - T - B, class: 'hit', tabindex: 0, role: 'img', 'aria-label': `Batch size ${m}: ${rows.map((k) => `${k} ${x2(speed[k][i].mid)}`).join(', ')}` });
      const show = () => {
        tip.replaceChildren(html('div', {}, `M = ${m}`), ...rows.map((k) => {
          const bar = html('i'); bar.style.background = `var(--${k})`;
          return html('div', {}, bar, k, html('b', {}, x2(speed[k][i].mid)), html('span', {}, range(speed[k][i])));
        }));
        cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
        const w = tip.offsetWidth, left = x(i) + 14 + w > W ? x(i) - 14 - w : x(i) + 14;
        tip.style.transform = `translate(${Math.max(0, Math.min(left, W - w))}px, ${key === 'h100' ? 130 : 150}px)`;
        tip.style.visibility = cross.style.visibility = 'visible';
      };
      for (const e of ['pointerenter', 'pointerdown', 'focus']) hit.addEventListener(e, show);
      for (const e of ['pointerleave', 'blur']) hit.addEventListener(e, hide);
      svg.append(hit);
    });
    host.replaceChildren(svg, tip);
  };
  let last = 0;
  new ResizeObserver(() => { if (host.clientWidth !== last) { last = host.clientWidth; draw(); } }).observe(host);
}
chart('h100');
chart('rtx4090');

// The same numbers as tables
for (const [key, name] of [['h100', 'H100 NVL, middle of four runs'], ['rtx4090', 'RTX 4090, one run']]) {
  const ks = Object.keys(data[key].speed);
  const head = html('tr', {}, html('th', { scope: 'col' }, 'M'), ...ks.map((k) => html('th', { scope: 'col' }, k)));
  const rows = M.map((m, i) => html('tr', {}, html('th', { scope: 'row' }, String(m)), ...ks.map((k) => {
    const v = data[key].speed[k][i].mid;
    return html('td', { className: v > 1.005 ? 'win' : '' }, x2(v));
  })));
  $('tables').append(html('div', {}, html('table', {}, html('caption', {}, name), html('thead', {}, head), html('tbody', {}, ...rows))));
}

// Output tiles
for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) $('cells').append(el('rect', { x: 150 + c * 28, y: 150 + r * 28, width: 28, height: 28, class: 'cell' }));

// Memory against math, every bar on one scale
const top = Math.max(...data.limits.flatMap((d) => [d.load, d.math]));
const ms = (v) => (v < 0.001 ? v.toFixed(5) : v.toFixed(3));
for (const d of data.limits) {
  const bar = (v, cls) => {
    const i = html('i', { className: cls });
    i.style.width = `max(2px, ${(v / top) * 100}%)`;
    return html('p', {}, i, ms(v));
  };
  $('limits').append(html('div', {}, html('span', {}, `M = ${d.M}`), html('div', { className: 'track' }, bar(d.load, 'hollow'), bar(d.math, 'full'))));
}

// Load slots
const timeline = (slots, top0, title) => {
  const n = 6, u = 13.5, X = 62, start = [], end = [];
  $('slots').append(el('text', { x: 0, y: top0 }, title));
  for (let i = 0; i < n; i++) {
    start[i] = i < slots ? 0 : end[i - slots];
    end[i] = Math.max(start[i] + 3, i ? end[i - 1] : 0) + 1;
    const y = top0 + 12 + i * 18;
    $('slots').append(
      el('text', { x: 0, y: y + 11, class: 'soft' }, `chunk ${i}`),
      el('rect', { x: X + start[i] * u, y, width: 3 * u, height: 13, class: 'box' }),
      el('rect', { x: X + (end[i] - 1) * u, y, width: u, height: 13, class: 'solid' }),
    );
  }
  return end[n - 1];
};
const one = timeline(1, 14, 'One slot: 24 ticks');
const four = timeline(4, 170, 'Four slots: 9 ticks');
if (one !== 24 || four !== 9) console.error('slot titles are out of date', one, four);

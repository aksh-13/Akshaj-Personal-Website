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

// Animations. Each one is a pure drawing of time t (0 to 1), so it can pause, loop, or rest on its last frame.
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const redraws = [];

function animate(figId, seconds, draw) {
  const fig = $(figId), button = fig.querySelector('.play'), HOLD = 2;
  let playing = !still, visible = false, clock = still ? seconds : 0, last = 0, frame = 0;
  const paint = () => draw(Math.min(clock / seconds, 1));
  const tick = (now) => {
    clock += Math.min((now - last) / 1000, 0.1);
    last = now;
    if (clock > seconds + HOLD) clock = 0;
    paint();
    frame = requestAnimationFrame(tick);
  };
  const update = () => {
    cancelAnimationFrame(frame);
    if (playing && visible) { last = performance.now(); frame = requestAnimationFrame(tick); }
    button.textContent = playing ? 'Pause' : 'Play';
  };
  button.addEventListener('click', () => {
    playing = !playing;
    if (playing && clock >= seconds) clock = 0;
    update();
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }, { threshold: 0.2 }).observe(fig);
  fig.seek = (t) => { playing = false; clock = t * seconds; update(); paint(); };
  redraws.push(paint);
  paint();
}

// All 14,336 tiles at M = 4096, numbered the way v2_grouped.py numbers them
{
  const ROWS = 64, COLS = 224, BAND = 8, TOTAL = ROWS * COLS, LIVE = 132;
  const fig = $('fig-grid'), canvas = fig.querySelector('canvas'), count = fig.querySelector('.count');
  const ctx = canvas.getContext('2d');
  const draw = (t) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round((w * ROWS) / COLS), c = w / COLS;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const css = getComputedStyle(document.body), color = (n) => css.getPropertyValue(n).trim();
    const head = t * (TOTAL + LIVE), done = Math.max(0, Math.min(TOTAL, Math.floor(head - LIVE)));
    const inBand = BAND * COLS, full = Math.floor(done / inBand), cols = Math.floor((done % inBand) / BAND), extra = done % BAND;
    ctx.fillStyle = color('--band');
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color('--ink');
    ctx.fillRect(0, 0, w, full * BAND * c);
    ctx.fillRect(0, full * BAND * c, cols * c, BAND * c);
    ctx.fillRect(cols * c, full * BAND * c, c, extra * c);
    ctx.fillStyle = color('--live');
    for (let i = done; i < Math.min(TOTAL, head); i++) {
      const band = Math.floor(i / inBand), k = i % inBand;
      ctx.globalAlpha = 0.3 + 0.7 * Math.min(1, (head - i) / LIVE);
      ctx.fillRect(Math.floor(k / BAND) * c, (band * BAND + (k % BAND)) * c, c, c);
    }
    ctx.globalAlpha = 1;
    // gaps between tiles, and wider ones between bands
    ctx.fillStyle = color('--bg');
    const gap = Math.max(0.5, c * 0.22);
    for (let x = 1; x < COLS; x++) ctx.fillRect(x * c - gap / 2, 0, gap, h);
    for (let y = 1; y < ROWS; y++) { const g = y % BAND ? gap : gap * 3; ctx.fillRect(0, y * c - g / 2, w, g); }
    count.textContent = `${done.toLocaleString('en-US')} of ${TOTAL.toLocaleString('en-US')} tiles`;
  };
  animate('fig-grid', 9, draw);
  new ResizeObserver(() => redraws[0]()).observe(canvas);
}

// One tile at a time: three slow tiles to follow, then the rest quickly
{
  const TILES = 32, CHUNKS = 8, SLOW = 3, slow = 1.8, fast = 0.35, seconds = SLOW * slow + (TILES - SLOW) * fast;
  const cells = [], count = $('fig-tile').querySelector('.count');
  for (let i = 0; i < TILES; i++) {
    const cell = el('rect', { x: 150 + Math.floor(i / 4) * 28, y: 150 + (i % 4) * 28, width: 28, height: 28, class: 'cell' });
    const fill = el('rect', { x: 150 + Math.floor(i / 4) * 28 + 1, y: 150 + (i % 4) * 28 + 1, width: 26, height: 26, class: 'solid', opacity: 0 });
    $('cells').append(cell, fill);
    cells.push(fill);
  }
  const at = (id, a) => { for (const k in a) $(id).setAttribute(k, a[k]); };
  animate('fig-tile', seconds, (t) => {
    const s = t * seconds, inSlow = s < SLOW * slow;
    const p = Math.min(TILES - 1e-6, inSlow ? s / slow : SLOW + (s - SLOW * slow) / fast);
    const n = Math.floor(p), k = Math.floor((p - n) * CHUNKS), end = t >= 1;
    const x = 150 + Math.floor(n / 4) * 28, y = 150 + (n % 4) * 28;
    cells.forEach((c, i) => {
      const live = i === n && !end;
      c.setAttribute('class', live ? 'live' : 'solid');
      c.setAttribute('opacity', live ? (k + 1) / CHUNKS : i <= n ? 1 : 0);
    });
    at('w-band', { x }); at('w-chunk', { x, y: 32 + k * 12 });
    at('x-band', { y }); at('x-chunk', { x: 28 + k * 12, y });
    count.textContent = `Tile ${n + 1} of ${TILES}`;
  });
}

// Memory against math: every bar grows at the same speed, on one scale
{
  const top = Math.max(...data.limits.flatMap((d) => [d.load, d.math]));
  const ms = (v, full) => (full < 0.001 ? v.toFixed(5) : v.toFixed(3));
  const bars = [];
  for (const d of data.limits) {
    const bar = (v, cls) => {
      const i = html('i', { className: cls }), label = document.createTextNode('');
      bars.push({ v, i, label });
      return html('p', {}, i, label);
    };
    $('limits').append(html('div', {}, html('span', {}, `M = ${d.M}`), html('div', { className: 'track' }, bar(d.load, 'hollow'), bar(d.math, 'full'))));
  }
  const count = $('fig-limits').querySelector('.count');
  animate('fig-limits', 6, (t) => {
    const now = t * top;
    for (const { v, i, label } of bars) {
      const shown = Math.min(v, now);
      i.style.width = `max(2px, ${(shown / top) * 100}%)`;
      i.classList.toggle('now', now < v);
      label.data = ms(shown, v);
    }
    count.textContent = `${now.toFixed(3)} ms`;
  });
}

// Load slots: the same six chunks with one slot and with four
{
  const N = 6, U = 13.5, X = 62, TICKS = 24, svg = $('slots'), blocks = [], lanes = [];
  const lane = (slots, y0, title) => {
    const start = [], end = [], text = el('text', { x: 0, y: y0 }, title);
    svg.append(text);
    for (let i = 0; i < N; i++) {
      start[i] = i < slots ? 0 : end[i - slots];
      end[i] = Math.max(start[i] + 3, i ? end[i - 1] : 0) + 1;
      const y = y0 + 12 + i * 18;
      svg.append(el('text', { x: 0, y: y + 11, class: 'soft' }, `chunk ${i}`));
      for (const [from, len, cls] of [[start[i], 3, 'box'], [end[i] - 1, 1, 'solid']]) {
        const rect = el('rect', { x: X + from * U, y, height: 13 });
        svg.append(rect);
        blocks.push({ rect, from, len, cls });
      }
    }
    lanes.push({ text, title, ticks: end[N - 1] });
  };
  lane(1, 14, 'One slot');
  lane(4, 170, 'Four slots');
  const head = el('line', { y1: 22, y2: 288, class: 'head' });
  svg.append(head);
  const count = $('fig-slots').querySelector('.count');
  animate('fig-slots', 7, (t) => {
    const now = t * TICKS;
    for (const { rect, from, len, cls } of blocks) {
      const w = Math.max(0, Math.min(len, now - from));
      rect.setAttribute('width', w * U);
      rect.setAttribute('visibility', w > 0 ? 'visible' : 'hidden');
      rect.setAttribute('class', w < len ? `${cls} live` : cls);
    }
    for (const { text, title, ticks } of lanes) text.textContent = now >= ticks ? `${title}: done in ${ticks} ticks` : title;
    head.setAttribute('x1', X + now * U); head.setAttribute('x2', X + now * U);
    head.setAttribute('visibility', t < 1 ? 'visible' : 'hidden');
    count.textContent = `Tick ${Math.floor(now)}`;
  });
}

// Canvas colours come from the theme, so repaint when it changes.
themeButton.addEventListener('click', () => redraws.forEach((r) => r()));

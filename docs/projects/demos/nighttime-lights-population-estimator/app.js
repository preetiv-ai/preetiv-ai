'use strict';
const $ = id => document.getElementById(id);
const num = n => Math.round(n).toLocaleString('en-NZ');
const round2 = n => { const s = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(n, 1))) - 1); return Math.round(n / s) * s; };
const COLOUR = { over: '#ff7d6b', near: '#efe3ea', under: '#4fb8d8' };
let W, H, coast, towns, results, picture, paths, chosen = null;
const view = { x: 0, y: 0, k: 1 };  // map pixel at the centre, and screen pixels per map pixel

const kind = t => { const r = t.estimate / Math.max(t.people, 1); return r > 1.25 ? 'over' : r < 0.75 ? 'under' : 'near'; };
const rangeFor = n => results.ranges.find(r => n >= r.from && n < r.to);

function toPath(shapes) {
  const p = new Path2D();
  for (const a of shapes) { for (let i = 0; i < a.length; i += 2) i ? p.lineTo(a[i], a[i + 1]) : p.moveTo(a[0], a[1]); p.closePath(); }
  return p;
}

async function colourLights() {
  const img = new Image();
  img.src = 'data/lights.png';
  await img.decode();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, W, H), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const v = a[i] / 255;
    a[i] = 255; a[i + 1] = 170 + 80 * v; a[i + 2] = 175 + 60 * v; a[i + 3] = v ? 255 * Math.min(1, 0.12 + v * 1.1) : 0;
  }
  g.putImageData(d, 0, 0);
  picture = c;
}

const cv = $('cv');
let queued = false;
const draw = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
function paint() {
  queued = false;
  if (!picture) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'), k = view.k * dpr;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#140c1a'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(k, 0, 0, k, cv.width / 2 - view.x * k, cv.height / 2 - view.y * k);
  g.fillStyle = '#33243f'; g.fill(coast, 'evenodd');
  g.imageSmoothingEnabled = view.k < 6;
  g.drawImage(picture, 0, 0);
  g.lineJoin = 'round';
  towns.forEach((t, i) => {
    g.lineWidth = (t === chosen ? 3.5 : 1.6) / view.k;
    g.strokeStyle = t === chosen ? '#fff' : COLOUR[kind(t)];
    g.stroke(paths[i]);
  });
}

const fit = () => Math.min(cv.clientWidth / W, cv.clientHeight / H) * 0.98;
function place(x, y, k) {
  view.k = Math.min(24, Math.max(fit(), k));
  view.x = Math.min(W, Math.max(0, x)); view.y = Math.min(H, Math.max(0, y));
  draw();
}
const home = () => place(W / 2, H / 2, fit());
function zoom(by, sx = cv.clientWidth / 2, sy = cv.clientHeight / 2) {
  const dx = sx - cv.clientWidth / 2, dy = sy - cv.clientHeight / 2, old = view.k, k = Math.min(24, Math.max(fit(), old * by));
  place(view.x + dx / old - dx / k, view.y + dy / old - dy / k, k);
}

function townAt(sx, sy) {
  const x = view.x + (sx - cv.clientWidth / 2) / view.k, y = view.y + (sy - cv.clientHeight / 2) / view.k;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  const inside = towns.find((t, i) => g.isPointInPath(paths[i], x, y, 'evenodd'));
  if (inside) return inside;
  let best = null, far = 22 / view.k;  // a fingertip's reach
  for (const t of towns) { const d = Math.hypot(t.cx - x, t.cy - y); if (d < far) { far = d; best = t; } }
  return best;
}

function choose(t, move) {
  chosen = t;
  const r = rangeFor(t.estimate), ratio = t.estimate / Math.max(t.people, 1);
  const card = $('card');
  card.replaceChildren();
  const add = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; card.append(e); return e; };
  add('h3', t.name);
  add('div', t.region, 'note');
  add('div', num(round2(t.estimate)), 'big');
  add('div', 'people estimated from the lights');
  add('div', num(round2(t.people)), 'big ' + kind(t));
  add('div', 'people counted in the 2023 census');
  add('p', ratio > 1.25 ? (ratio >= 10 ? 'The estimate is more than ten times too high.' : `The estimate is ${ratio >= 2 ? ratio.toFixed(1) + ' times the real count' : Math.round((ratio - 1) * 100) + '% too high'}.`)
    : ratio < 0.75 ? `The estimate is ${Math.round((1 - ratio) * 100)}% too low.` : `The estimate is within ${Math.max(1, Math.ceil(Math.abs(ratio - 1) * 100))}%.`).style.marginTop = '14px';
  const dl = add('dl', '');
  const rows = [['Lit area', `${num(t.area_km2)} km²`], ['Average brightness', (t.light / t.area_km2).toFixed(1)]];
  if (r) rows.push(['Likely range', `${num(round2(t.estimate * r.low))} to ${num(round2(t.estimate * r.high))}`]);
  if (t.light2018 > 1) rows.push(['Light since 2018', `${t.light >= t.light2018 ? '+' : '−'}${Math.abs(Math.round((t.light / t.light2018 - 1) * 100))}%`]);
  if (t.people2018 >= 100) rows.push(['People since 2018', `${t.people >= t.people2018 ? '+' : '−'}${Math.abs(Math.round((t.people / t.people2018 - 1) * 100))}%`]);
  for (const [a, b] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; dl.append(dt, dd); }
  if (move) place(t.cx, t.cy, Math.min(8, 0.5 * Math.min(cv.clientWidth, cv.clientHeight) / t.span));
  draw(); plot();
}

function plot() {
  const svg = $('plot'), w = svg.clientWidth, h = svg.clientHeight, m = { l: 62, r: 14, t: 12, b: 46 };
  if (!w || !towns) return;
  const lo = Math.log10(100), hi = Math.log10(2e6);
  const X = v => m.l + (Math.log10(v) - lo) / (hi - lo) * (w - m.l - m.r), Y = v => h - m.b - (Math.log10(v) - lo) / (hi - lo) * (h - m.t - m.b);
  const ticks = [[100, '100'], [1e3, '1,000'], [1e4, '10,000'], [1e5, '100,000'], [1e6, '1 million']];
  const dots = towns.filter(t => t.people >= 100 && t.estimate >= 100);
  let s = ticks.map(([v, l]) => `<line class="grid" x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${h - m.b}"/><line class="grid" x1="${m.l}" x2="${w - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>` +
    `<text x="${X(v)}" y="${h - m.b + 18}" text-anchor="middle">${w < 520 && v >= 1e5 ? (v === 1e5 ? '100k' : '1m') : l}</text><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v >= 1e5 ? (v === 1e5 ? '100k' : '1m') : l}</text>`).join('');
  s += `<line class="same" x1="${X(100)}" y1="${Y(100)}" x2="${X(2e6)}" y2="${Y(2e6)}"/>`;
  s += dots.map(t => `<circle class="d" data-i="${towns.indexOf(t)}" cx="${X(t.people)}" cy="${Y(t.estimate)}" r="5.5" fill="${COLOUR[kind(t)]}"/>`).join('');
  for (const [n, dx, anchor] of [['Auckland', -11, 'end'], ['Christchurch', -11, 'end'], ['Dunedin', 11, 'start'], ['Bluff', -11, 'end']]) {
    const t = towns.find(q => q.name === n);
    if (t && t !== chosen) s += `<text class="name" x="${X(t.people) + dx}" y="${Y(t.estimate) + 4}" text-anchor="${anchor}">${n}</text>`;
  }
  s += `<text x="${(m.l + w - m.r) / 2}" y="${h - 6}" text-anchor="middle">People counted</text><text x="${m.l + 8}" y="${m.t + 12}">People estimated</text>`;
  svg.innerHTML = s;
  const label = t => {
    svg.querySelectorAll('.tip').forEach(e => e.remove());
    if (!t || t.people < 100 || t.estimate < 100) return;
    const ns = 'http://www.w3.org/2000/svg', c = document.createElementNS(ns, 'circle'), e = document.createElementNS(ns, 'text');
    c.setAttribute('class', 'sel tip'); c.setAttribute('cx', X(t.people)); c.setAttribute('cy', Y(t.estimate)); c.setAttribute('r', 9);
    const left = X(t.people) > w * 0.6;
    e.setAttribute('class', 'name tip'); e.setAttribute('x', X(t.people) + (left ? -14 : 14)); e.setAttribute('y', Y(t.estimate) - 10); e.setAttribute('text-anchor', left ? 'end' : 'start');
    e.textContent = t.name; e.style.cssText = 'paint-order:stroke;stroke:#251a2e;stroke-width:4px';
    svg.append(c, e);
  };
  label(chosen);
  svg.onpointermove = ev => label(towns[ev.target.dataset?.i] || chosen);
  svg.onpointerleave = () => label(chosen);
  svg.onclick = ev => { const t = towns[ev.target.dataset?.i]; if (t) choose(t, true); };
}

const areaOf = v => 3 * (300 ** (v / 100)), brightOf = v => 1.5 * (12 ** (v / 100));
function calculate() {
  const area = areaOf(+$('c-area').value), bright = brightOf(+$('c-bright').value), f = results.formula;
  const n = f.a * (area * bright) ** f.light * area ** f.area, r = rangeFor(n);
  $('o-area').textContent = `${area < 10 ? area.toFixed(1) : num(area)} km²`;
  $('o-bright').textContent = `${bright.toFixed(1)} nW/cm²/sr`;
  const big = document.createElement('strong');
  big.textContent = `${num(round2(n))} people`;
  $('c-out').replaceChildren(big, r ? `Likely between ${num(round2(n * r.low))} and ${num(round2(n * r.high))}.` : 'Too small for a useful range.');
}

function bars(id, rows, max, show) {
  $(id).replaceChildren(...rows.map(([name, v, best]) => {
    const row = document.createElement('div'), s = document.createElement('span'), t = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b');
    row.className = 'row' + (best ? ' best' : ''); s.textContent = name; i.style.width = `${v / max * 100}%`; b.textContent = show(v); t.append(i); row.append(s, t, b);
    return row;
  }));
}

function fillText() {
  const m = results.models, t = results.time;
  $('n-real').textContent = results.real_towns;
  $('f-both').textContent = m.light_area.false_towns; $('f-area').textContent = m.area.false_towns;
  bars('models', [['Brightness and area', m.light_area.typical_factor, true], ['Area only', m.area.typical_factor], ['Same rate everywhere', m.ratio.typical_factor], ['Total light only', m.light.typical_factor], ['Boosted trees', m.trees.typical_factor]]
    .map(([a, v, b]) => [a, v - 1, b]), 0.7, v => `${(v + 1).toFixed(2)} times`);
  bars('time', [['Light', t.light_growth, true], ['People', t.people_growth]], 0.18, v => `+${(v * 100).toFixed(0)}%`);
  $('t-corr').textContent = t.correlation.toFixed(2);
  $('dark').textContent = `${Math.round(results.people_in_the_dark * 100)}%`;
  $('leak').textContent = `${results.census_outlines.typical_factor.toFixed(2)} times`;
  $('ranges').replaceChildren(...results.ranges.map((r, i) => {
    const mid = [2000, 10000, 50000][i], d = document.createElement('div'), s = document.createElement('strong');
    s.textContent = `${num(round2(mid * r.low))} to ${num(round2(mid * r.high))}`;
    d.append(`${num(mid)} people, expect`, s);
    return d;
  }));
  const empty = towns.filter(q => q.estimate >= 1000 && q.people < 500).sort((a, b) => b.estimate - a.estimate);
  $('n-false').textContent = empty.length;
  $('spots').replaceChildren(...empty.slice(0, 12).map(q => {
    const b = document.createElement('button'), s = document.createElement('strong'), e = document.createElement('span');
    s.textContent = q.name;
    e.textContent = `${q.region}. Estimate ${num(round2(q.estimate))}, census ${num(q.people)}.`;
    b.append(s, e);
    if (q.site) b.append(document.createElement('br'), `Close to the ${q.site}`);
    b.onclick = () => { choose(q, true); $('map').scrollIntoView({ block: 'start' }); };
    return b;
  }));
}

function listen() {
  const held = new Map();
  let start = null, gap = 0;
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); held.set(e.pointerId, at(e)); start = held.size === 1 ? at(e) : null; gap = 0; };
  cv.onpointermove = e => {
    if (!held.has(e.pointerId)) return;
    const was = held.get(e.pointerId), now = at(e);
    held.set(e.pointerId, now);
    if (held.size === 2) {
      const [a, b] = [...held.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap) zoom(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      gap = g;
    } else place(view.x - (now[0] - was[0]) / view.k, view.y - (now[1] - was[1]) / view.k, view.k);
  };
  cv.onpointerup = e => {
    const p = at(e);
    held.delete(e.pointerId);
    if (start && Math.hypot(p[0] - start[0], p[1] - start[1]) < 6) { const t = townAt(...p); if (t) choose(t); }
  };
  cv.onpointercancel = e => held.delete(e.pointerId);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015), ...at(e)); }, { passive: false });
  cv.onkeydown = e => {
    const step = 60 / view.k, go = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (go) { e.preventDefault(); place(view.x + go[0], view.y + go[1], view.k); }
    if (e.key === '+' || e.key === '=') zoom(1.5);
    if (e.key === '-') zoom(1 / 1.5);
  };
  $('z-in').onclick = () => zoom(1.8); $('z-out').onclick = () => zoom(1 / 1.8); $('z-all').onclick = home;
  $('find').onchange = e => {
    const q = e.target.value.trim().toLowerCase();
    const t = q && (towns.find(v => v.label.toLowerCase() === q) || towns.find(v => v.label.toLowerCase().startsWith(q)));
    if (t) choose(t, true);
  };
  $('c-area').oninput = $('c-bright').oninput = calculate;
  let lastW = 0;
  const resized = new ResizeObserver(() => { if (cv.clientWidth !== lastW) { lastW = cv.clientWidth; place(view.x, view.y, view.k); } draw(); plot(); });
  resized.observe(cv); resized.observe($('plot'));
}

(async () => {
  try {
    const data = await (await fetch('data/map.json')).json();
    ({ towns, results } = data);
    [W, H] = data.size;
    coast = toPath(data.coast);
    paths = towns.map(t => toPath(t.shape));
    const seen = {};
    for (const t of towns) {
      let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
      for (const a of t.shape) for (let i = 0; i < a.length; i += 2) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); }
      t.cx = (x0 + x1) / 2; t.cy = (y0 + y1) / 2; t.span = Math.max(x1 - x0, y1 - y0);
      seen[t.name] = (seen[t.name] || 0) + 1;
    }
    for (const t of towns) t.label = seen[t.name] > 1 ? `${t.name} (${num(t.area_km2)} km²)` : t.name;
    $('names').replaceChildren(...towns.map(t => new Option(t.region, t.label)));
    fillText(); calculate();
    await colourLights();
    $('wait').remove();
    listen(); home();
    choose(towns.find(t => t.name === 'Hamilton') || towns[0]);
  } catch (e) {
    $('wait').textContent = 'The map could not load. Open this page through a web server, not as a file.';
    console.error(e);
  }
})();

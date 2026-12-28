{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sign = (v, d = 1) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d) + ' °C';
const pct = v => Math.round(v * 100) + '%';
const toHeat = r => (r - 128) / 12.7;

// Colour ramps: heat runs blue to red through a pale middle at 0 = same as farmland
const RAMPS = {
  heat: { lo: -7, hi: 7, unit: '°C', ticks: ['−7', 'same as farmland', '+7 °C'], stops: [[0, 24, 92, 150], [.25, 98, 168, 210], [.5, 243, 240, 232], [.72, 240, 128, 92], [.88, 204, 38, 30], [1, 112, 4, 22]] },
  tree: { lo: 0, hi: 100, ticks: ['No trees', 'All trees'], stops: [[0, 240, 243, 236], [.5, 112, 178, 120], [1, 14, 84, 48]] },
  roof: { lo: 0, hi: 60, ticks: ['No roofs', '60% roof'], stops: [[0, 240, 241, 243], [.5, 158, 134, 196], [1, 66, 28, 116]] }
};
function lut(r) {
  return Array.from({ length: 256 }, (_, i) => {
    const t = i / 255, k = Math.max(1, r.stops.findIndex(s => s[0] >= t)), a = r.stops[k - 1], b = r.stops[k], f = (t - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map(j => Math.round(a[j] + (b[j] - a[j]) * f));
  });
}

const cv = $('cv'), ctx = cv.getContext('2d'), pic = document.createElement('canvas');
let W, H, V, I, subs, res, byId, layer = 'heat', sel = null, hover = 0, view = { x: 0, y: 0, k: 1 }, queued = false;

async function pixels(url) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}

function paint() {
  const r = RAMPS[layer], L = lut(r), g = pic.getContext('2d'), out = g.createImageData(W, H), o = out.data, ch = { heat: 0, tree: 1, roof: 2 }[layer];
  for (let p = 0; p < o.length; p += 4) {
    if (!I[p + 1]) continue;                        // sea: leave clear
    const raw = V[p + ch];
    let c = [120, 140, 144];                        // land never seen without cloud
    if (layer !== 'heat' || raw) {
      const v = layer === 'heat' ? toHeat(raw) : raw;
      c = L[Math.max(0, Math.min(255, Math.round((v - r.lo) / (r.hi - r.lo) * 255)))];
    }
    o[p] = c[0]; o[p + 1] = c[1]; o[p + 2] = c[2]; o[p + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const k = $('ramp').getContext('2d');
  for (let x = 0; x < 240; x++) { k.fillStyle = `rgb(${L[Math.round(x / 239 * 255)]})`; k.fillRect(x, 0, 1, 1); }
  $('ticks').innerHTML = r.ticks.map(t => `<span>${t}</span>`).join('');
  $('grey').hidden = layer !== 'heat';
  for (const l of Object.keys(RAMPS)) $('l-' + l).setAttribute('aria-pressed', l === layer);
  draw();
}

const draw = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
function trace(s) {
  ctx.beginPath();
  for (const ring of s.rings) ring.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x - view.x) * view.k, (y - view.y) * view.k));
}
function render() {
  queued = false;
  const d = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.fillStyle = '#0f4450'; ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = view.k < 3;
  ctx.drawImage(pic, -view.x * view.k, -view.y * view.k, W * view.k, H * view.k);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(12,43,49,.28)';
  if (view.k > .45) for (const s of subs) { trace(s); ctx.stroke(); }
  for (const [s, c, t] of [[byId.get(hover), 'rgba(12,43,49,.8)', 2], [sel, '#0c2b31', 5], [sel, '#fff', 2.5]]) if (s) { trace(s); ctx.strokeStyle = c; ctx.lineWidth = t; ctx.stroke(); }
  // names, biggest suburbs first, skipping any that would touch
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const used = [[0, 0, 210, 66], [w - 70, 0, w, 160], [0, h - 104, 310, h]];
  for (const s of [...(sel ? [sel] : []), ...subs]) {
    const big = s === sel, x = (s.cx - view.x) * view.k, y = (s.cy - view.y) * view.k;
    if (x < 0 || y < 0 || x > w || y > h) continue;
    ctx.font = `600 ${big ? 16 : 13}px Archivo, Arial, sans-serif`;
    const m = ctx.measureText(s.name).width / 2 + 5, b = [x - m, y - 11, x + m, y + 11];
    if (!big && (m * 2 > s.w * view.k * 1.3 || b[0] < 0 || b[2] > w || used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]))) continue;
    used.push(b); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3.5; ctx.strokeText(s.name, x, y); ctx.fillStyle = '#0c2b31'; ctx.fillText(s.name, x, y);
  }
}
const least = () => Math.min(cv.clientWidth / W, cv.clientHeight / H) * .9;
function clamp() {
  view.k = Math.max(least(), Math.min(8, view.k));
  const vw = cv.clientWidth / view.k, vh = cv.clientHeight / view.k;
  view.x = Math.max(-vw / 2, Math.min(W - vw / 2, view.x)); view.y = Math.max(-vh / 2, Math.min(H - vh / 2, view.y));
}
function centre(x, y, k) { view.k = k; clamp(); view.x = x - cv.clientWidth / 2 / view.k; view.y = y - cv.clientHeight / 2 / view.k; clamp(); draw(); }
function zoom(f, px = cv.clientWidth / 2, py = cv.clientHeight / 2) {
  const x = view.x + px / view.k, y = view.y + py / view.k; view.k *= f; view.k = Math.max(least(), Math.min(8, view.k));
  view.x = x - px / view.k; view.y = y - py / view.k; clamp(); draw();
}
function at(px, py) {
  const x = Math.floor(view.x + px / view.k), y = Math.floor(view.y + py / view.k);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  const p = (y * W + x) * 4;
  return { land: I[p + 1], id: I[p], days: I[p + 2], heat: V[p] ? toHeat(V[p]) : null, tree: V[p + 1], roof: V[p + 2] };
}

function choose(s, move) {
  sel = s; $('find').value = s.name;
  if (move) centre(s.cx, s.cy, Math.min(cv.clientWidth / s.w, cv.clientHeight / s.h) * .45);
  const word = s.heat >= 0 ? 'hotter' : 'cooler';
  $('card').innerHTML = `<h3>${esc(s.name)}</h3><p class="big">${sign(s.heat)}</p><p>${word} than farmland. Number ${s.rank} of ${subs.length} from hottest.</p>
    <dl><dt>Hottest tenth of it</dt><dd>above ${sign(s.p90)}</dd><dt>Tree cover</dt><dd>${pct(s.tree)}</dd><dt>Roofs</dt><dd>${pct(s.roof)}</dd><dt>Paved and other built ground</dt><dd>${pct(s.paved)}</dd><dt>Clear days used</dt><dd>${s.days}</dd></dl>`;
  slide(); draw();
}
function slide() {
  const top = Math.min(20, Math.floor(sel.paved * 100)), m = $('more'); m.max = Math.max(top, 1); m.disabled = top < 1;
  const [e, lo, hi] = res.drivers.within_suburb.tree_for_paved, n = Math.min(+m.value, top) / 100;
  $('more-out').textContent = top < 1 ? 'There is almost no paved ground here to swap.' :
    `Turning ${Math.round(n * 100)}% of ${sel.name} from paving into tree cover goes with ground about ${Math.abs(e * n).toFixed(1)} °C cooler on average, judging by streets that already have it.`;
}

const bar = (list, max, cls) => list.map(s => `<button data-id="${s.id}"><span>${esc(s.name)}</span><i class="${cls}" style="width:${Math.abs(s.heat) / max * 100}%"></i><b>${sign(s.heat)}</b></button>`).join('');

function fill() {
  const { summary: S, drivers: D, sensitivity: E, spots, scenes } = res, w = D.within_suburb;
  $('t-gap').textContent = S.urban_minus_rural.toFixed(1); $('t-n').textContent = S.scenes;
  const hot = subs.slice(0, 10), cool = subs.slice(-10).reverse();
  $('hot').innerHTML = bar(hot, Math.abs(cool[0].heat), ''); $('cool').innerHTML = bar(cool, Math.abs(cool[0].heat), 'c');
  $('spots').innerHTML = spots.slice(0, 12).map((s, i) => `<button data-spot="${i}"><strong>${esc(s.name)}</strong><em>${sign(s.heat)}</em><span>${Math.round(s.ha)} ha, ${pct(s.roof)} roof, ${pct(s.tree)} trees. Hot on ${s.hot_days} of ${s.days} clear days.</span></button>`).join('');
  $('bytree').innerHTML = D.by_tree.map(b => `<div class="row"><span>${b.tree.replace('-', ' to ')} trees</span><i style="width:${Math.max(0, b.mean) / 4 * 100}%"></i><b>${sign(b.mean)} <small>(${b.p25.toFixed(1).replace('-', '−')} to ${b.p75.toFixed(1)})</small></b></div>`).join('');
  $('t-swap').textContent = sign(w.tree_for_paved[0] / 10); $('t-roof').textContent = sign(w.roof[0] / 10);
  $('t-model').textContent = `Tree cover alone explains ${pct(D.scores['tree cover only'].r2)} of the difference between squares in parts of the city the model had not seen. Adding roofs, paving, distance from the coast, height and brightness lifts that to ${pct(D.scores['boosted trees, all'].r2)}.`;
  const by = [...scenes].sort((a, b) => a.rural_ndvi - b.rural_ndvi), dry = by[0], wet = by.at(-1);
  const day = s => new Date(s.date + 'T12:00').toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' });
  $('t-dry').textContent = `On ${day(wet)}, when pasture was green, the city was ${wet.uhi.toFixed(1)} °C hotter than the farms. On ${day(dry)}, in a drought, the gap was only ${dry.uhi.toFixed(1)} °C. Bare, dry paddocks heat up much like a car park.`;
  $('t-hotday').textContent = `${dry.urban.toFixed(0)} °C`; $('t-forest').textContent = `${S.urban_minus_forest.toFixed(1)} °C`;
  const c = S.sea_check;
  $('t-sea').textContent = `Checked against ERA5 sea temperatures in the Hauraki Gulf, the readings run ${Math.abs(c.bias).toFixed(1)} °C ${c.bias < 0 ? 'cold' : 'warm'} on average. An offset shared by city and farmland cancels out when they are compared.`;
  $('t-half').textContent = `Alternate days rank the suburbs almost identically (correlation ${S.split_half_r.toFixed(2)}).`;
  const g = E.map(e => e.urban_minus_rural).sort((a, b) => a - b);
  $('t-sens').textContent = `The least certain input is how well roofs and roads radiate heat. Across a plausible range the city gap moves between ${g[0].toFixed(1)} and ${g[1].toFixed(1)} °C, and suburb rankings barely change.`;
  $('names').innerHTML = [...subs].sort((a, b) => a.name.localeCompare(b.name)).map(s => `<option value="${esc(s.name)}">`).join('');

  const svg = $('dry');
  const plot = () => {
    const w = svg.clientWidth, h = 320, x = v => 40 + (v - .38) / .36 * (w - 56), y = v => h - 48 - v / 6 * (h - 72);
    svg.innerHTML = [0, 2, 4, 6].map(v => `<line x1="40" x2="${w - 8}" y1="${y(v)}" y2="${y(v)}"/><text x="32" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')
      + `<text x="0" y="12">City minus farmland, °C</text><text x="40" y="${h - 14}">Dry, brown pasture</text><text x="${w - 8}" y="${h - 14}" text-anchor="end">Green pasture</text>`
      + scenes.map(s => `<g><title>${day(s)}: city ${s.urban} °C, farmland ${s.rural} °C, gap ${s.uhi} °C</title><circle cx="${x(s.rural_ndvi)}" cy="${y(s.uhi)}" r="7"/></g>`).join('')
      + [dry, wet].map(s => `<text x="${x(s.rural_ndvi) + (s === wet ? -12 : 12)}" y="${y(s.uhi) + 5}" text-anchor="${s === wet ? 'end' : 'start'}">${day(s)}</text>`).join('');
  };
  const sized = new ResizeObserver(plot); sized.observe(svg);
}

function wire() {
  const pts = new Map(); let moved = 0, gap = 0;
  const pos = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, pos(e)); cv.setPointerCapture(e.pointerId); if (pts.size === 1) moved = 0; gap = 0; });
  cv.addEventListener('pointermove', e => {
    const [x, y] = pos(e), old = pts.get(e.pointerId);
    if (old) {
      if (pts.size === 1) { view.x -= (x - old[0]) / view.k; view.y -= (y - old[1]) / view.k; clamp(); draw(); }
      moved += Math.abs(x - old[0]) + Math.abs(y - old[1]); pts.set(e.pointerId, [x, y]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; }
    }
    if (e.pointerType !== 'mouse') return;
    const c = at(x, y), t = $('tip'), id = c?.land ? c.id : 0;
    if (id !== hover) { hover = id; draw(); }
    t.hidden = !c?.land || !!old;
    if (!t.hidden) {
      const n = byId.get(c.id)?.name;
      t.innerHTML = `${n ? `<strong>${esc(n)}</strong><br>` : ''}${c.heat === null ? 'Too cloudy to measure' : `${sign(c.heat)} against farmland`}<br>${c.tree}% trees, ${c.roof}% roof`;
      t.style.left = Math.min(x + 14, cv.clientWidth - 210) + 'px'; t.style.top = Math.min(y + 14, cv.clientHeight - 80) + 'px';
    }
  });
  const up = e => { const tap = e.type === 'pointerup' && pts.size === 1 && moved < 8; pts.delete(e.pointerId); gap = 0; if (tap) { const c = at(...pos(e)), s = c?.land && byId.get(c.id); if (s) choose(s); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { $('tip').hidden = true; hover = 0; draw(); });
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey && document.activeElement !== cv) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .002), ...pos(e)); }, { passive: false });
  cv.addEventListener('dblclick', e => zoom(2, ...pos(e)));
  cv.addEventListener('keydown', e => {
    const d = 60 / view.k, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
    if (m) { view.x += m[0]; view.y += m[1]; clamp(); draw(); } else if (e.key === '+' || e.key === '=') zoom(1.5); else if (e.key === '-') zoom(1 / 1.5); else return;
    e.preventDefault();
  });
  $('z-in').onclick = () => zoom(1.6); $('z-out').onclick = () => zoom(1 / 1.6); $('z-all').onclick = () => centre(W / 2, H / 2, 0);
  for (const l of Object.keys(RAMPS)) $('l-' + l).onclick = () => { layer = l; paint(); };
  $('find').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''), s = subs.find(s => s.key === q); if (s) choose(s, true); });
  $('find').addEventListener('focus', e => e.target.select());
  $('more').addEventListener('input', slide);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-id],[data-spot]'); if (!b) return;
    if (b.dataset.id) choose(byId.get(+b.dataset.id), true); else { const s = res.spots[+b.dataset.spot]; layer = 'heat'; paint(); centre(s.x, s.y, 3); }
    $('map').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  const fit = new ResizeObserver(() => { clamp(); draw(); }); fit.observe(cv);
}

(async () => {
  try {
    const [a, b, s, r] = await Promise.all([pixels('data/layers.png'), pixels('data/index.png'), fetch('data/suburbs.json').then(x => x.json()), fetch('data/results.json').then(x => x.json())]);
    V = a.data; I = b.data; W = pic.width = a.width; H = pic.height = a.height; subs = s; res = r;
    byId = new Map(subs.map(s => [s.id, s]));
    for (const s of subs) {
      const big = s.rings.reduce((m, q) => q.length > m.length ? q : m), xs = big.map(p => p[0]), ys = big.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      Object.assign(s, { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, key: s.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '') });
    }
    $('wait').remove(); fill(); paint(); wire();
    centre(980, 1290, Math.max(cv.clientWidth / 1250, cv.clientHeight / 1250)); choose(subs[0]);
    document.fonts?.ready.then(draw);
  } catch (e) { console.error(e); if ($('wait')) $('wait').textContent = 'The map data did not load. Reload the page, or open it through a web server.'; }
})();
}

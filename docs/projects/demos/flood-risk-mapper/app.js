{
const $ = id => document.getElementById(id), F = window.FLOOD, L = window.LAYERS;
const W = F.width, H = F.height, order = F.storms.slice().sort((a, b) => a.rain - b.rain);
const canvas = $('map'), ctx = canvas.getContext('2d');
// Depth classes: from metres, colour, label.
const CLASS = [[.1, [168, 224, 255], '0.1 m'], [.3, [92, 182, 255], '0.3'], [1, [32, 122, 240], '1'], [2, [12, 70, 190], '2'], [4, [48, 24, 130], '4'], [6, [20, 6, 62], '6+']];
const COMPARE = { 1: [31, 123, 255], 2: [255, 176, 0], 3: [255, 63, 164], 4: [154, 154, 154] };
const data = {}, bases = {};
let mode = 'rain', base = 'before', chosen = 'before', storm = order.findIndex(s => s.id === 'gabrielle'), frame = 0, timer = 0, overlay = null, pin = null;
let view = { x: 0, y: 0, k: 1 };

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function pixels(src) {               // raw bytes of an image: {w, h, d}
  const i = await load(src), c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(i, 0, 0);
  return { w: i.width, h: i.height, d: x.getImageData(0, 0, i.width, i.height).data };
}
const get = async (key, src) => data[key] ||= await pixels(src);

function paint(p, colour) {
  const c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
  const x = c.getContext('2d'), im = x.createImageData(p.w, p.h), o = im.data;
  for (let i = 0; i < p.d.length; i += 4) {
    const q = p.d[i] && colour(p.d[i]);
    if (q) { o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2]; o[i + 3] = q[3] || 215; }
  }
  x.putImageData(im, 0, 0);
  return c;
}
const table = Array.from({ length: 256 }, (_, v) => { let r = null; for (const c of CLASS) if (v / 20 >= c[0] - 1e-9) r = c[1]; return r; });

const current = () => mode === 'compare' ? ['compare', L.compare] : mode === 'play' ? ['f' + frame, L.frames[frame]] : [order[storm].id, L[order[storm].id]];
const painted = {};
let job = 0;
async function refresh() {
  const n = ++job, [key, src] = current(), p = await get(key, src);
  const o = painted[key] ||= paint(p, key === 'compare' ? v => COMPARE[v] : v => table[v]);
  if (n !== job) return;
  overlay = o; draw(); if (pin) tip();
}

function size() {
  const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1;
  canvas.width = r.width * d; canvas.height = r.height * d; return r;
}
const least = () => { const r = canvas.getBoundingClientRect(); return Math.max(r.width / W, r.height / H) * .98; };
function clamp() {
  const r = canvas.getBoundingClientRect(); view.k = Math.min(8, Math.max(Math.min(r.width / W, r.height / H), view.k));
  const w = W * view.k, h = H * view.k;
  view.x = w < r.width ? (r.width - w) / 2 : Math.min(0, Math.max(r.width - w, view.x));
  view.y = h < r.height ? (r.height - h) / 2 : Math.min(0, Math.max(r.height - h, view.y));
}
function fit(all) {                        // open on the lower valley, or show everything
  const r = canvas.getBoundingClientRect();
  if (all) view = { x: 0, y: 0, k: 0 };
  else { const k = Math.max(least(), r.width / 1010); view = { k, x: r.width / 2 - 740 * k, y: r.height / 2 - 1010 * k }; }
  clamp(); draw();
}
function draw() {
  const d = devicePixelRatio || 1, r = canvas.getBoundingClientRect();
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
  ctx.imageSmoothingEnabled = view.k < 2;
  if (bases[base]) ctx.drawImage(bases[base], view.x, view.y, W * view.k, H * view.k);
  if (overlay) ctx.drawImage(overlay, view.x, view.y, W * view.k, H * view.k);
  if (pin) { ctx.beginPath(); ctx.arc(view.x + (pin.i + .5) * view.k, view.y + (pin.j + .5) * view.k, 7, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = '#000'; ctx.stroke(); }
  const km = [.25, .5, 1, 2, 5].find(v => v * 1000 / F.res * view.k > 60) || 5;
  $('scale').firstElementChild.style.width = km * 1000 / F.res * view.k + 'px';
  $('scale').lastElementChild.textContent = km < 1 ? km * 1000 + ' m' : km + ' km';
}
function zoom(f, cx, cy) {
  const k = view.k; view.k *= f; const r = canvas.getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2;
  view.k = Math.min(8, Math.max(Math.min(r.width / W, r.height / H), view.k)); const g = view.k / k;
  view.x = cx - (cx - view.x) * g; view.y = cy - (cy - view.y) * g; clamp(); draw(); if (pin) place();
}

const clockText = m => { const t = F.start_hour * 60 + m, d = Math.floor(t / 1440), h = Math.floor(t / 60) % 24, q = String(t % 60).padStart(2, '0'); return `${(h + 11) % 12 + 1}:${q} ${h < 12 ? 'am' : 'pm'}, ${13 + d} Feb`; };
async function tip() {
  const [key, src] = current(), p = await get(key, src), z = await get('height', L.height); if (!pin) return;
  const s = W / p.w, v = p.d[4 * (Math.floor(pin.j / s) * p.w + Math.floor(pin.i / s))], n = 4 * (pin.j * W + pin.i);
  const ground = (z.d[n] * 256 + z.d[n + 1]) / 100 - 5, out = [];
  if (key === 'compare') out.push(['Dry in both', 'Flooded in both', 'Flood seen from space, not in the model', 'Flooded in the model, no silt seen', 'Not scored'][v]);
  else out.push(v >= 2 ? `Water ${(v / 20).toFixed(1)} m deep` : 'No flooding here');
  if (mode === 'rain' && order[storm].id === 'gabrielle' && v >= 6) {
    const a = await get('arrive', L.arrive), q = a.d[n]; if (q) out.push('First over 30 cm at about ' + clockText(Math.round((q - 1) / 8 * 2) * 30));
  }
  if (ground > -.4) out.push(`Ground ${ground.toFixed(1)} m above sea level`);
  $('tip').innerText = out.join('\n'); $('tip').hidden = false; place();
}
function place() {
  const r = canvas.getBoundingClientRect(), t = $('tip'), x = view.x + pin.i * view.k, y = view.y + pin.j * view.k;
  t.style.left = Math.max(4, Math.min(r.width - t.offsetWidth - 4, x + 14)) + 'px'; t.style.top = Math.max(4, Math.min(r.height - t.offsetHeight - 4, y + 14)) + 'px';
}

const bar = (name, value, max, text, me) => `<div class="bar${me ? ' me' : ''}"><span>${name}</span><i style="width:${100 * value / max}%"></i><b>${text}</b></div>`;
function words() {
  const s = order[storm], cyclone = s.id === 'gabrielle';
  $('mm').textContent = s.rain + ' mm'; $('amount').value = storm; $('amount').setAttribute('aria-valuetext', s.rain + ' millimetres');
  const f = F.flows, near = s.flow < f['50-year'] ? 'Smaller than the published 50-year flood.' : s.flow < f['100-year'] ? 'Between the published 50-year and 100-year floods.' : s.flow < f['500-year'] ? 'Between the published 100-year and 500-year floods.' : '';
  $('which').textContent = cyclone ? 'Cyclone Gabrielle, 13 to 14 February 2023. This is the storm the model was tuned to.' : near;
  $('flow').textContent = s.flow.toLocaleString('en-NZ') + ' m³/s'; $('wet').textContent = s.km2.toFixed(1) + ' km²'; $('deep').textContent = s.deep.toFixed(1) + ' km²';
  const rows = Object.entries(f).filter(([k]) => !(cyclone && k === 'Cyclone Gabrielle')).map(([k, v]) => [k === 'Cyclone Gabrielle' ? k : k + ' flood', v]);
  rows.push([cyclone ? 'Gabrielle, modelled' : 'This storm', s.flow, 1]); rows.sort((a, b) => a[1] - b[1]);
  $('bars').innerHTML = rows.map(r => bar(r[0], r[1], 2400, r[1].toLocaleString('en-NZ'), r[2])).join('');
}
function setMode(m) {
  mode = m; stop();
  for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.v === m);
  for (const v of ['rain', 'play', 'compare']) $(v).hidden = v !== m;
  $('depthkey').hidden = m === 'compare';
  setBase(m === 'compare' ? 'after' : chosen); time(frame); refresh();
}
function setBase(b) { base = b; $('b-' + b).checked = true; draw(); }
function time(f) { frame = f; $('time').value = f; $('clock').textContent = clockText(f * F.frame_minutes); }
function stop() { clearInterval(timer); timer = 0; $('go').textContent = 'Play'; }

const sc = F.scores.model, best = Object.entries(F.scores.terrain_only).sort((a, b) => b[1].csi - a[1].csi)[0];
$('c1').textContent = sc.hit_km2.toFixed(1) + ' km²'; $('c2').textContent = sc.missed_km2.toFixed(1) + ' km²'; $('c3').textContent = sc.extra_km2.toFixed(1) + ' km²';
const pc = v => Math.round(v * 100) + '%';
$('duel').innerHTML = bar('Rain and flow model', sc.csi, 1, pc(sc.csi), 1) + bar('Height only', best[1].csi, 1, pc(best[1].csi));
$('duelnote').textContent = `Overlap is the area both show, divided by the area either shows. The height-only map floods everything within ${best[0]} m of river level, the cut-off that suits this flood best. Some of the pink is narrow side streams that do look silted in the photo, but were too thin to join the mapped flood.`;
$('ramp').innerHTML = CLASS.map(c => `<span style="border-color:rgb(${c[1]})">${c[2]}</span>`).join('');
$('time').max = L.frames.length - 1; frame = Math.min(42, L.frames.length - 1);

$('amount').max = order.length - 1;
$('amount').oninput = e => { storm = +e.target.value; words(); refresh(); };
$('time').oninput = e => { stop(); time(+e.target.value); refresh(); };
$('go').onclick = () => { if (timer) return stop(); if (frame >= L.frames.length - 1) time(0); $('go').textContent = 'Pause'; timer = setInterval(async () => { if (frame >= L.frames.length - 1) return stop(); time(frame + 1); refresh(); }, 260); };
$('mode').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.v); };
$('base').onchange = e => { chosen = e.target.value; setBase(chosen); };
$('zin').onclick = () => zoom(1.5); $('zout').onclick = () => zoom(1 / 1.5); $('zfit').onclick = () => { fit(true); if (pin) place(); };
canvas.addEventListener('wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoom(Math.exp(-e.deltaY / 400), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
canvas.onkeydown = e => { const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) { view.x += m[0]; view.y += m[1]; } else if (e.key === '+' || e.key === '=') zoom(1.5); else if (e.key === '-') zoom(1 / 1.5); else return; e.preventDefault(); clamp(); draw(); if (pin) place(); };
const touch = new Map(); let moved = 0, gap = 0;
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); if (touch.size === 1) moved = 0; gap = 0; };
canvas.onpointermove = e => {
  const a = touch.get(e.pointerId); if (!a) return;
  const dx = e.clientX - a[0], dy = e.clientY - a[1]; touch.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (touch.size === 2) { const [p, q] = [...touch.values()], g = Math.hypot(p[0] - q[0], p[1] - q[1]), r = canvas.getBoundingClientRect(); if (gap) zoom(g / gap, (p[0] + q[0]) / 2 - r.left, (p[1] + q[1]) / 2 - r.top); gap = g; return; }
  view.x += dx; view.y += dy; clamp(); draw(); if (pin) place();
};
canvas.onpointercancel = e => touch.delete(e.pointerId);
canvas.onpointerup = e => {
  touch.delete(e.pointerId); gap = 0; if (moved > 8 || touch.size) return;
  const r = canvas.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - view.x) / view.k), j = Math.floor((e.clientY - r.top - view.y) / view.k);
  if (i < 0 || j < 0 || i >= W || j >= H) { pin = null; $('tip').hidden = true; } else { pin = { i, j }; tip(); } draw();
};
let started = false;
const watch = new ResizeObserver(() => { size(); if (started) { clamp(); draw(); if (pin) place(); } else { started = true; fit(); } }); watch.observe(canvas);

words(); setMode('rain');
(async () => {
  bases.before = await load(L.before); draw(); $('wait').hidden = true;
  for (const k of ['after', 'terrain']) { bases[k] = await load(L[k]); draw(); }
})().catch(() => { $('wait').textContent = 'The maps could not be loaded. Reload the page to try again.'; });
}

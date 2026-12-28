{
const $ = id => document.getElementById(id);
const NAMES = ['Unburned or very low', 'Low', 'Moderate-low', 'Moderate-high', 'High'];
const DEFAULTS = [0.10, 0.27, 0.44, 0.66];
const COLOURS = [[141, 143, 134], [255, 224, 138], [251, 164, 67], [225, 74, 38], [140, 15, 58]];
const HA = 0.04; // one 20 m cell
const cache = {};
let fires = [], fire, data, cuts = [...DEFAULTS], split = 35, asked = 0;
let view = {x: 0, y: 0, k: 1, fit: 1};
const day = s => new Date(s + 'T12:00').toLocaleDateString('en-NZ', {day: 'numeric', month: 'short', year: 'numeric'});
const num = n => Math.round(n).toLocaleString('en-NZ');
const when = () => $('whenY').checked ? 'year' : 'after';
const value = q => q / 100 - 0.5; // stored as whole steps of 0.01, starting at -0.5
const classOf = q => { let c = 0; while (c < 4 && q >= Math.round((cuts[c] + 0.5) * 100)) c++; return c; };

async function unpack(text) {
  const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function load(id) {
  return cache[id] ??= (async () => {
    const reply = await fetch(`data/${id}.json`);
    if (!reply.ok) throw new Error(reply.status);
    const d = await reply.json();
    for (const k of ['dnbr', 'left', 'flags']) d[k] = await unpack(d[k]);
    return d;
  })().catch(e => { delete cache[id]; throw e; });
}

async function choose(id) {
  const turn = ++asked;
  fire = fires.find(f => f.id === id);
  data = null;
  for (const b of $('fires').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  $('wait').hidden = false; $('wait').textContent = 'Loading the map…';
  $('pin').hidden = true; $('spot').textContent = 'Click the map to read a spot.';
  $('over').hidden = true;
  pictures();
  try {
    const d = await load(id);
    if (turn !== asked) return;
    data = d;
    $('wait').hidden = true;
    fit(); paint();
  } catch { if (turn === asked) $('wait').textContent = 'The map data did not load. Choose the fire again to retry.'; }
}

function pictures() {
  const look = $('lookI').checked ? 'infrared' : 'true';
  $('imgB').src = `data/${fire.id}-before-${look}.jpg`;
  $('imgA').src = `data/${fire.id}-${when()}-${look}.jpg`;
  $('tagB').textContent = 'Before, ' + day(fire.days.before);
  $('tagA').textContent = (when() === 'year' ? 'A year on, ' : 'After, ') + day(fire.days[when()]);
}

function paint() {
  if (!data) return;
  const {rows, cols, flags} = data, grid = when() === 'year' ? data.left : data.dnbr;
  const over = $('over'), wide = $('wide').checked, count = [0, 0, 0, 0, 0];
  over.width = cols; over.height = rows;
  const pen = over.getContext('2d'), img = pen.createImageData(cols, rows);
  for (let i = 0; i < grid.length; i++) {
    const burned = flags[i] & 1, land = flags[i] & 2;
    if (grid[i] === 255 || !(burned || (wide && land))) continue;
    const c = classOf(grid[i]);
    if (burned) count[c]++;
    if (c) img.data.set([...COLOURS[c], 255], i * 4);
  }
  pen.putImageData(img, 0, 0);
  over.hidden = !$('showS').checked;
  const sum = count.reduce((a, b) => a + b, 0);
  $('total').textContent = when() === 'year' ? 'Change still there a year on' : `${num(sum * HA)} hectares burned`;
  NAMES.forEach((_, c) => { $('ha' + c).textContent = `${num(count[c] * HA)} ha, ${Math.round(100 * count[c] / sum)}%`; });
}

function place() {
  const map = $('map'), w = map.clientWidth, k = view.k * view.fit;
  if (!data) return;
  const W = data.cols * k, H = data.rows * k, h = map.clientHeight;
  view.x = W <= w ? (w - W) / 2 : Math.min(0, Math.max(w - W, view.x));
  view.y = H <= h ? (h - H) / 2 : Math.min(0, Math.max(h - H, view.y));
  const s = $('world').style;
  s.width = W + 'px'; s.height = H + 'px'; s.transform = `translate(${view.x}px,${view.y}px)`;
  const cut = Math.min(W, Math.max(0, w * split / 100 - view.x));
  $('imgA').style.clipPath = $('over').style.clipPath = `inset(0 0 0 ${cut}px)`;
  $('bar').style.left = split + '%';
  if (view.pin) { $('pin').style.left = view.pin[0] * k + 'px'; $('pin').style.top = view.pin[1] * k + 'px'; }
}
function fit() {
  const map = $('map');
  view = {x: 0, y: 0, k: 1, fit: Math.min(map.clientWidth / data.cols, map.clientHeight / data.rows)};
  place();
}
function zoom(by, px = $('map').clientWidth / 2, py = $('map').clientHeight / 2) {
  const k = Math.min(8, Math.max(1, view.k * by)), r = k / view.k;
  view.x = px - (px - view.x) * r; view.y = py - (py - view.y) * r; view.k = k;
  place();
}

function read(x, y) {
  if (!data) return;
  const k = view.k * view.fit, c = Math.floor((x - view.x) / k), r = Math.floor((y - view.y) / k);
  if (c < 0 || r < 0 || c >= data.cols || r >= data.rows) return;
  const i = r * data.cols + c, spot = $('spot'), q = data.dnbr[i], left = data.left[i];
  view.pin = [c + .5, r + .5]; $('pin').hidden = false; place();
  if (!(data.flags[i] & 2) || q === 255) { spot.textContent = 'Water, snow or no clear view here, so there is no reading.'; return; }
  const v = value(q);
  if (!(data.flags[i] & 1)) { spot.textContent = `Outside the mapped fire. Change in burn ratio: ${v.toFixed(2)}.`; return; }
  const later = left === 255 ? 'Cloud hid it a year on.' : `A year on, ${Math.max(0, value(left)).toFixed(2)} of that had still not come back.`;
  spot.textContent = `${NAMES[classOf(q)]} severity. Burn ratio fell by ${v.toFixed(2)}. ${later}`;
}

function sliders() {
  $('classes').innerHTML = NAMES.map((n, c) => `<div class="cls"><i style="background:rgb(${COLOURS[c]})"></i><span>${n}</span><output id="ha${c}"></output>` +
    (c ? `<input type="range" id="cut${c}" min="0.05" max="1.2" step="0.01" aria-label="Lowest change counted as ${n}">` : '') + '</div>').reverse().join('');
  cuts.forEach((_, i) => $('cut' + (i + 1)).addEventListener('input', e => {
    cuts[i] = +e.target.value;
    for (let j = i + 1; j < 4; j++) cuts[j] = Math.max(cuts[j], cuts[i]);
    for (let j = i - 1; j >= 0; j--) cuts[j] = Math.min(cuts[j], cuts[i]);
    show(); paint();
  }));
  show();
}
function show() {
  cuts.forEach((v, i) => { const s = $('cut' + (i + 1)); s.value = v; s.setAttribute('aria-valuetext', `change of ${v.toFixed(2)} or more`); s.title = v.toFixed(2); });
}

function charts() {
  const by = [...fires].sort((a, b) => b.high_share - a.high_share);
  $('shares').innerHTML = by.map(f => {
    const ha = NAMES.slice(1).map(n => f.classes_ha[n]), sum = ha.reduce((a, b) => a + b, 0);
    return `<div class="row"><span><b>${f.name}</b> ${num(f.burned_ha)} ha burned</span><div class="stack">` +
      ha.map((v, i) => `<i style="width:${100 * v / sum}%;background:var(--c${i + 1})" title="${NAMES[i + 1]}: ${num(v)} ha">${v / sum > .09 ? Math.round(100 * v / sum) + '%' : ''}</i>`).join('') + '</div></div>';
  }).join('') + '<div class="key">' + NAMES.slice(1).map((n, i) => `<span><i style="background:var(--c${i + 1})"></i>${n}</span>`).join('') + '</div>';
  $('back').innerHTML = [...fires].sort((a, b) => a.regained_after_a_year - b.regained_after_a_year).map(f => {
    const p = Math.round(100 * f.regained_after_a_year);
    return `<div class="row"><span><b>${f.name}</b> ${p}%</span><div class="meter"><i style="width:${p}%"></i></div></div>`;
  }).join('');
  $('areas').innerHTML = fires.map(f => `<div class="row"><span><b>${f.name}</b></span>
    <span>Satellite <em>${num(f.enclosed_ha)}</em></span><div class="meter"><i style="width:${f.enclosed_ha / 52}%"></i></div>
    <span><a href="${f.reported_link}">${f.reported_by}</a> <em>${num(f.reported)}</em></span><div class="meter pale"><i style="width:${f.reported / 52}%"></i></div></div>`).join('');
}

const map = $('map');
let drag = null;
const at = e => { const b = map.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
const slide = p => { split = Math.min(100, Math.max(0, p)); $('swipe').value = split; place(); };
map.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return;
  const [x, y] = at(e);
  drag = {x, y, vx: view.x, vy: view.y, bar: !!e.target.closest('#bar'), moved: false};
  map.setPointerCapture(e.pointerId);
});
map.addEventListener('pointermove', e => {
  if (!drag) return;
  const [x, y] = at(e);
  if (Math.hypot(x - drag.x, y - drag.y) > 4) drag.moved = true;
  if (!drag.moved) return;
  if (drag.bar || view.k === 1) slide(100 * x / map.clientWidth);
  else { view.x = drag.vx + x - drag.x; view.y = drag.vy + y - drag.y; place(); }
});
map.addEventListener('pointerup', e => { if (drag && !drag.moved) read(...at(e)); drag = null; });
map.addEventListener('pointercancel', () => { drag = null; });
map.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, ...at(e)); }, {passive: false});
map.addEventListener('keydown', e => {
  const step = {ArrowLeft: -3, ArrowRight: 3}[e.key];
  if (step) { e.preventDefault(); slide(split + step); } else if (e.key === '+') zoom(1.5); else if (e.key === '-') zoom(1 / 1.5);
});
$('zin').onclick = () => zoom(1.6);
$('zout').onclick = () => zoom(1 / 1.6);
$('swipe').addEventListener('input', e => slide(+e.target.value));
$('reset').onclick = () => { cuts = [...DEFAULTS]; show(); paint(); };
for (const id of ['whenA', 'whenY', 'lookT', 'lookI']) $(id).addEventListener('change', () => { pictures(); paint(); });
for (const id of ['showS', 'wide']) $(id).addEventListener('change', paint);
const size = new ResizeObserver(() => {
  if (!data) return;
  view.fit = Math.min(map.clientWidth / data.cols, map.clientHeight / data.rows);
  place();
});
size.observe(map);

sliders();
fetch('data/fires.json').then(r => r.json()).then(list => {
  fires = list;
  $('fires').innerHTML = fires.map(f => `<button data-id="${f.id}" id="fire-${f.id}"><b>${f.name}</b>${f.region}, ${day(f.started).slice(-8)}</button>`).join('');
  $('fires').onclick = e => { const b = e.target.closest('button'); if (b) choose(b.dataset.id); };
  charts();
  choose('tongariro');
}).catch(() => { $('wait').textContent = 'The map data did not load. Reload the page to try again.'; });
}

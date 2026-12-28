{
const $ = id => document.getElementById(id);
const COLOUR = ['#8fce5a', '#e8b93c', '#ff7a1a', '#c98a4b', '#fff25c', '#f0d9a0', '#ffc400', '#8a3fb0', '#d81b60',
  '#a67c2d', '#7a4a1e', '#ff8fb8', '#6d8fd6', '#1f9e6e', '#13c4c4', '#0b5d3b', '#bfae8a', '#a8201a'];
const pct = v => Math.round(v * 100);
const day = s => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6));
const nice = (d, o) => d.toLocaleDateString('en-NZ', o || {day: 'numeric', month: 'short', year: 'numeric'});
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
let info, patch, photo, where, step = 0, field = 0, view = 'guess', timer = 0;
const guess = f => f.guesses[step];

function drawMap() {
  const c = $('map').getContext('2d'), S = 8, N = 128;
  c.drawImage(photo, step * N, 0, N, N, 0, 0, 1024, 1024);
  if (view !== 'photo') {
    const small = new OffscreenCanvas(N, N), s = small.getContext('2d'), img = s.createImageData(N, N);
    const paint = patch.fields.map(f => {
      const g = guess(f);
      if (view === 'real') return COLOUR[f.crop];
      if (!g) return null;
      if (view === 'check') return g[0][0] === f.crop ? '#4caf50' : '#e53935';
      return COLOUR[g[0][0]];
    }).map(h => h && [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    where.forEach((n, i) => {
      const p = n && paint[n - 1];
      if (p) img.data.set([...p, 215], i * 4);
    });
    s.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = false;
    c.drawImage(small, 0, 0, 1024, 1024);
    c.imageSmoothingEnabled = true;
  }
  const edges = (test, colour, width) => {
    c.beginPath();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = where[y * N + x], r = x < N - 1 ? where[y * N + x + 1] : a, d = y < N - 1 ? where[(y + 1) * N + x] : a;
      if (a !== r && test(a, r)) { c.moveTo((x + 1) * S, y * S); c.lineTo((x + 1) * S, (y + 1) * S); }
      if (a !== d && test(a, d)) { c.moveTo(x * S, (y + 1) * S); c.lineTo((x + 1) * S, (y + 1) * S); }
    }
    c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'square'; c.stroke();
  };
  edges(() => true, 'rgba(20,24,12,.6)', 2);
  const mine = (a, b) => a === field + 1 || b === field + 1;
  edges(mine, '#14180c', 11);
  edges(mine, '#fff', 5);
}

function drawField() {
  const f = patch.fields[field], g = guess(f), names = info.crops;
  $('name').textContent = g ? `Guess: ${names[g[0][0]].toLowerCase()}` : 'Too early to say';
  const right = g && g[0][0] === f.crop;
  $('truth').textContent = !g ? `The model needs two months of images. The field is really ${names[f.crop].toLowerCase()}.`
    : right ? `Right. ${(f.pixels / 100).toFixed(1)} ha field.`
    : `Wrong. It is really ${names[f.crop].toLowerCase()}. ${(f.pixels / 100).toFixed(1)} ha field.`;
  $('truth').className = !g ? '' : right ? 'good' : 'bad';
  $('guesses').replaceChildren(...(g || []).map(([k, p]) => {
    const li = el('li'), n = el('span'), i = el('i');
    i.style.background = COLOUR[k];
    n.append(i, names[k]);
    li.append(n, el('b', pct(p) + '%'));
    return li;
  }));
  const W = $('curve').clientWidth, H = 190, L = 28, last = patch.days.at(-1), first = patch.days[0];
  const x = d => L + (d - first) / (last - first) * (W - L - 6), y = v => 160 - Math.min(1, Math.max(-.1, v)) * 145;
  const pts = f.ndvi.map((v, i) => v == null ? null : [x(patch.days[i]), y(v), i]).filter(Boolean);
  const line = p => p.map(q => q.slice(0, 2).map(n => n.toFixed(1)).join()).join(' ');
  const months = [[30, 'Oct'], [122, 'Jan'], [212, 'Apr'], [303, 'Jul'], [395, 'Oct']];
  $('curve').innerHTML = [0, .5, 1].map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="0" y="${y(v) + 4}">${v}</text>`).join('')
    + months.map(([d, m]) => `<text x="${x(d)}" y="${H - 6}" text-anchor="middle">${m}</text>`).join('')
    + `<polyline points="${line(pts)}" fill="none" stroke="var(--line)" stroke-width="3"/>`
    + `<polyline points="${line(pts.filter(p => p[2] <= step))}" fill="none" stroke="var(--deep)" stroke-width="3"/>`
    + `<line x1="${x(patch.days[step])}" x2="${x(patch.days[step])}" y1="10" y2="168" stroke="var(--red)" stroke-width="2"/>`;
}

function draw() {
  $('date').value = step;
  $('when').textContent = nice(day(patch.dates[step]));
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  const ok = patch.fields.filter(f => guess(f) && guess(f)[0][0] === f.crop).length;
  $('score').textContent = guess(patch.fields[0])
    ? `Using images up to this date, the model names ${ok} of ${patch.fields.length} fields on this map correctly.`
    : 'The model starts guessing after two months of images.';
  const shown = new Set(patch.fields.map(f => view === 'real' ? f.crop : view === 'guess' && guess(f) ? guess(f)[0][0] : -1));
  const items = view === 'check' && guess(patch.fields[0]) ? [['#4caf50', 'Right'], ['#e53935', 'Wrong']]
    : [...shown].filter(k => k >= 0).sort((a, b) => a - b).map(k => [COLOUR[k], info.crops[k]]);
  $('key').replaceChildren(...items.map(([c, n]) => {
    const li = el('li'), i = el('i');
    i.style.background = c;
    li.append(i, n);
    return li;
  }));
  drawMap();
  drawField();
}

function stop() { clearInterval(timer); timer = 0; $('play').textContent = 'Play'; }

async function open(id) {
  stop();
  const img = new Image();
  img.src = `patches/${id}.jpg`;
  const [p] = await Promise.all([fetch(`patches/${id}.json`).then(r => r.json()), img.decode()]);
  if ($('place').value !== String(id)) return;
  patch = p; photo = img;
  where = Uint8Array.from(atob(p.where), c => c.charCodeAt(0));
  $('date').max = p.dates.length - 1;
  step = p.days.findLastIndex(d => d <= 310);
  field = p.fields.reduce((b, f, i) => f.pixels > p.fields[b].pixels ? i : b, 0);
  draw();
}

function row(name, value, note, off) {
  const r = el('div', null, 'row' + (off ? ' off' : '')), s = el('span'), bar = el('div'), i = el('i');
  s.append(el('span', name), el('b', pct(value)));
  i.style.width = pct(value) + '%';
  bar.append(i);
  r.append(s, bar);
  if (note) r.append(el('small', note));
  return r;
}

function season() {
  const s = info.results.season, W = $('season').clientWidth, L = 34, R = 14, H = 300;
  const x = i => L + i / (s.length - 1) * (W - L - R), y = v => 255 - v * 235;
  const months = s.map(p => new Date(p.before + 'T00:00'));
  const line = k => s.map((p, i) => `${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');
  $('season').innerHTML = [0, .25, .5, .75, 1].map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="0" y="${y(v) + 4}">${pct(v)}</text>`).join('')
    + months.map((m, i) => W < 560 && i % 2 ? '' : `<text x="${x(i)}" y="${H - 20}" text-anchor="middle">1 ${nice(m, {month: 'short'})}</text>`).join('')
    + `<polyline points="${line('accuracy')}" fill="none" stroke="var(--deep)" stroke-width="4"/><polyline points="${line('macro_f1')}" fill="none" stroke="var(--red)" stroke-width="4"/>`
    + s.map((p, i) => W < 560 && i % 2 ? '' : `<text x="${x(i)}" y="${y(p.accuracy) - 10}" text-anchor="middle">${pct(p.accuracy)}</text><text x="${x(i)}" y="${y(p.macro_f1) + 20}" text-anchor="middle">${pct(p.macro_f1)}</text>`).join('');
}

function charts() {
  const r = info.results, b = info.baselines;
  $('lede').textContent = `This model watches ${r.fields.toLocaleString('en-NZ')} French fields from space for a year and names the right crop, out of 18, for ${pct(r.overall.accuracy)}% of them. Move through the season to see the guesses change.`;
  const names = {'most common crop': 'Always say meadow', 'one July image': 'One July image', 'boosted trees, whole season': 'Whole season, boosted trees'};
  $('methods').append(...Object.entries(b).map(([k, v]) => row(names[k], v.test.macro_f1, `${pct(v.test.accuracy)}% of fields correct`, true)),
    row('Whole season, transformer (the one on this page)', r.overall.macro_f1, `${pct(r.overall.accuracy)}% of fields correct`));
  const place = {t30uxv: 'Normandy', t31tfj: 'Provence', t31tfm: 'Burgundy', t32ulu: 'Alsace'};
  for (const [t, v] of Object.entries(r.regions))
    $('regions').append(row(`${place[t]}, in training`, v.trained_on_all.accuracy), row(`${place[t]}, never seen`, v.never_seen.accuracy, null, true));
  $('crops').append(...r.crops.map((c, i) => ({...c, i})).sort((p, q) => q.f1 - p.f1).map(c => {
    const miss = r.confusion[c.i].map((n, k) => [k === c.i ? -1 : n, k]).sort((p, q) => q[0] - p[0])[0];
    return row(c.crop, c.f1, `${c.fields.toLocaleString('en-NZ')} fields. ${pct(miss[0] / c.fields)}% called ${info.crops[miss[1]].toLowerCase()}`);
  }));
  season();
}

$('map').onclick = e => {
  const b = $('map').getBoundingClientRect();
  const n = where[Math.min(127, Math.floor((e.clientY - b.top) / b.height * 128)) * 128 + Math.min(127, Math.floor((e.clientX - b.left) / b.width * 128))];
  if (n) { field = n - 1; draw(); }
};
$('date').oninput = e => { stop(); step = +e.target.value; draw(); };
$('place').onchange = e => open(e.target.value);
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; draw(); });
const move = by => { field = (field + by + patch.fields.length) % patch.fields.length; draw(); };
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('play').onclick = () => {
  if (timer) return stop();
  if (step === patch.dates.length - 1) step = 0;
  $('play').textContent = 'Pause';
  timer = setInterval(() => { step++; draw(); if (step >= patch.dates.length - 1) stop(); }, 450);
};
const resize = new ResizeObserver(() => { if (patch) { drawField(); season(); } });
(async () => {
  info = await fetch('index.json').then(r => r.json());
  const seen = {};
  $('place').append(...info.patches.map(p => {
    const o = el('option', `${p.place} ${seen[p.place] = (seen[p.place] || 0) + 1}, ${p.fields} fields`);
    o.value = p.patch;
    return o;
  }));
  charts();
  await open(info.patches[0].patch);
  resize.observe($('season'));
})();
}

{
const { makeFloor, orderStream, Sim, goalOf } = Warehouse, { strategies } = Allocation;
const $ = id => document.getElementById(id), floor = makeFloor(), sides = ['a', 'b'];
let sims = [], stream, seed = 7, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, last = 0, part = 1;

$('floors').innerHTML = sides.map((s, i) => `<div>
  <label for="how-${s}">${i ? 'Right' : 'Left'} warehouse<select id="how-${s}">${Object.entries(strategies).map(([id, x]) => `<option value="${id}">${x.name}</option>`).join('')}</select></label>
  <p class="how soft" id="say-${s}"></p>
  <canvas id="map-${s}" role="img" aria-label="Warehouse floor seen from above, with robots moving between racks and packing stations"></canvas>
  <dl class="stats"><div><dt>delivered</dt><dd id="done-${s}"></dd></div><div><dt>steps per order, on average</dt><dd id="avg-${s}"></dd></div><div><dt>orders waiting</dt><dd id="wait-${s}"></dd></div></dl></div>`).join('');
$('how-a').value = 'oldest'; $('how-b').value = 'match';

// ---- Running both warehouses on the same orders
const deliver = orders => sims.forEach(s => s.add(orders.map(o => ({ ...o }))));
function tick() { deliver(stream.next(sims[0].t, +$('pace').value / 100)); sims.forEach(s => s.step()); }
function restart(warm = 0) {
  stream = orderStream(floor, seed);
  sims = sides.map(s => new Sim({ floor, robots: +$('robots').value, assign: strategies[$('how-' + s).value].assign, move: $('move').value, seed }));
  for (let i = 0; i < warm; i++) tick();
  part = 1; show();
}
function show() {
  sides.forEach((s, i) => {
    const sim = sims[i], d = sim.done;
    $('say-' + s).textContent = strategies[$('how-' + s).value].how;
    $('done-' + s).textContent = d.length;
    $('avg-' + s).textContent = d.length ? Math.round(d.reduce((t, o) => t + o.done - o.born, 0) / d.length) : '–';
    $('wait-' + s).textContent = sim.open.length;
  });
  for (const id of ['robots', 'pace', 'speed']) $(id + 'V').textContent = $(id).value;
  $('play').textContent = playing ? 'Pause' : 'Play';
  $('fix').disabled = !sims[0].out.length;
  $('break').disabled = !sims[0].robots.length;
  draw();
}

// ---- Drawing
const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
const paint = name => { probe.style.color = `var(--${name})`; return getComputedStyle(probe).color; };
let look, base = {};
function refresh() { look = Object.fromEntries(['floor', 'rack', 'shelf', 'box', 'late', 'hi', 'ink', 'line', 'bg'].map(n => [n, paint(n)])); base = {}; if (sims.length) draw(); }
const at = c => [c % floor.W, (c / floor.W) | 0];

function ground(w, h, u) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = look.floor; g.fillRect(0, 0, w, h);
  for (let x = 1; x < floor.W; x += 3) for (const y of [1, 6]) {
    g.fillStyle = look.rack; g.fillRect((x + 0.06) * u, (y + 0.04) * u, 1.88 * u, 3.92 * u);
    g.fillStyle = look.shelf;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) g.fillRect((x + i + 0.14) * u, (y + j + 0.12) * u, 0.72 * u, 0.76 * u);
  }
  // Packing stations: hazard-striped squares on the bottom wall.
  for (const s of floor.stations) {
    const [x, y] = at(s);
    g.save(); g.beginPath(); g.rect(x * u, y * u, u, u); g.clip();
    g.fillStyle = look.hi; g.fillRect(x * u, y * u, u, u);
    g.strokeStyle = '#16181b'; g.lineWidth = u * 0.17;
    for (let k = -1; k < 3; k++) { g.beginPath(); g.moveTo((x + k * 0.5) * u, (y + 1) * u); g.lineTo((x + k * 0.5 + 1) * u, y * u); g.stroke(); }
    g.fillStyle = look.floor; g.fillRect((x + 0.17) * u, (y + 0.17) * u, 0.66 * u, 0.83 * u);
    g.restore();
  }
  return c;
}
function draw() {
  sides.forEach((s, i) => {
    const cv = $('map-' + s), sim = sims[i], dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * dpr), h = Math.round(w * floor.H / floor.W);
    if (!w) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d'), u = w / floor.W;
    if (!base[w]) base[w] = ground(w, h, u);
    g.drawImage(base[w], 0, 0);
    for (const o of sim.open) {
      const [x, y] = at(o.shelf);
      g.fillStyle = sim.t - o.born > 100 ? look.late : look.box;
      g.fillRect((x + 0.2) * u, (y + 0.2) * u, 0.6 * u, 0.6 * u);
      g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect((x + 0.44) * u, (y + 0.2) * u, 0.12 * u, 0.6 * u);
    }
    const spot = b => { const [x0, y0] = at(b.prev), [x1, y1] = at(b.pos); return [(x0 + (x1 - x0) * part + 0.5) * u, (y0 + (y1 - y0) * part + 0.5) * u]; };
    g.strokeStyle = look.ink; g.lineWidth = Math.max(1, u * 0.06); g.globalAlpha = 0.4;
    for (const b of sim.robots) if (!b.load && b.queue.length) { const [x, y] = spot(b), [p, q] = at(b.queue[0].shelf); g.beginPath(); g.moveTo(x, y); g.lineTo((p + 0.5) * u, (q + 0.5) * u); g.stroke(); }
    g.globalAlpha = 1;
    for (const b of sim.robots) {
      const [x, y] = spot(b);
      g.beginPath(); g.roundRect(x - 0.4 * u, y - 0.4 * u, 0.8 * u, 0.8 * u, 0.22 * u);
      g.fillStyle = look.hi; g.fill(); g.strokeStyle = '#16181b'; g.lineWidth = Math.max(1, u * 0.09); g.stroke();
      if (b.load) { g.fillStyle = look.box; g.fillRect(x - 0.24 * u, y - 0.24 * u, 0.48 * u, 0.48 * u); g.lineWidth = Math.max(0.75, u * 0.05); g.strokeRect(x - 0.24 * u, y - 0.24 * u, 0.48 * u, 0.48 * u); }
      else { g.fillStyle = '#16181b'; g.beginPath(); g.arc(x, y, 0.1 * u, 0, 7); g.fill(); }
    }
  });
}
function frame(now) {
  const gap = Math.min(now - last, 200); last = now;
  if (playing && !document.hidden) {
    part += gap / 1000 * $('speed').value;
    if (part >= 1) { while (part >= 1) { tick(); part -= 1; } show(); } else draw();
  }
  requestAnimationFrame(frame);
}

// ---- Controls
const stop = ids => { for (const s of sims) for (const id of ids) { const b = s.robots.find(r => r.id === id); if (b) s.breakdown(b); } show(); };
$('play').onclick = () => { playing = !playing; if (!playing) part = 1; show(); };
$('one').onclick = () => { playing = false; tick(); part = 1; show(); };
$('burst').onclick = () => { deliver(stream.burst(sims[0].t, 20)); show(); };
$('break').onclick = () => stop(sims[0].robots.slice(0, 3).map(b => b.id));
$('fix').onclick = () => { for (const s of sims) while (s.repair()); show(); };
$('again').onclick = () => { seed = 1 + Math.floor(Math.random() * 1e6); restart(); };
for (const id of ['how-a', 'how-b', 'robots', 'move']) $(id).addEventListener('input', () => restart());
for (const id of ['pace', 'speed']) $(id).addEventListener('input', show);
sides.forEach((s, i) => $('map-' + s).addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * floor.W, y = (e.clientY - r.top) / r.height * floor.H;
  const hit = sims[i].robots.map(b => { const [p, q] = at(b.pos); return [Math.hypot(p + 0.5 - x, q + 0.5 - y), b.id]; }).sort((a, b) => a[0] - b[0])[0];
  if (hit && hit[0] < 1.3) stop([hit[1]]);
}));

// ---- Results
const R = RESULTS, panels = [['Quiet: 20 orders per 100 steps', R.loads.quiet.rows], ['Busy: 40 orders per 100 steps', R.loads.busy.rows], ['Rush: 60 orders per 100 steps', R.loads.rush.rows], ['Busy, and 4 of the 12 robots break for 200 steps', R.breakdown]];
$('n').textContent = R.seeds;
$('jamN').textContent = R.jam.filter(j => j.robots >= 4).length * R.seeds;
$('panels').innerHTML = panels.map(([title, rows]) => {
  const max = Math.max(...rows.map(r => r.slow)), bar = (k, v, top) => `<i class="${k}" style="width:${v / max * 82}%"></i><span style="left:${v / max * 82}%;top:${top}px">${Math.round(v)}</span>`;
  return `<div><h3>${title}</h3>${rows.map(r => `<div class="row"><span>${strategies[r.id].name}</span><div class="track">${bar('a', r.mean, 2)}${bar('s', r.slow, 18)}</div></div>`).join('')}</div>`;
}).join('');

function fleet(pick) {
  const svg = $('fleet'), w = svg.clientWidth, h = svg.clientHeight, L = 40, B = 46, T = 26, F = R.fleet;
  if (!w) return;
  const x = v => L + v / 100 * (w - L - 14), y = v => h - B - v / 450 * (h - B - T);
  const line = k => F.map((f, i) => (i ? 'L' : 'M') + x(f.robots) + ' ' + y(f[k])).join('');
  svg.innerHTML = [0, 100, 200, 300, 400].map(v => `<line x1="${L}" x2="${w - 14}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join('')
    + [0, 20, 40, 60, 80, 100].map(v => `<text x="${x(v)}" y="${h - B + 20}" text-anchor="middle">${v}</text>`).join('')
    + `<text x="0" y="14">Deliveries per 100 steps</text><text x="${w - 14}" y="${h - 6}" text-anchor="end">Robots on the floor</text>`
    + `<path d="${line('ghost')}" fill="none" stroke="var(--soft)" stroke-width="2" stroke-dasharray="6 5"/><path d="${line('aside')}" fill="none" stroke="var(--bar)" stroke-width="3"/>`
    + `<text class="name" x="${x(60)}" y="${y(330)}" text-anchor="end">If robots could pass</text><text class="name" x="${x(60)}" y="${y(330) + 18}" text-anchor="end">through each other</text><text class="name" x="${x(78)}" y="${y(68)}" text-anchor="middle">Real traffic</text>`
    + (pick ? `<line x1="${x(pick.robots)}" x2="${x(pick.robots)}" y1="${T}" y2="${h - B}" stroke="var(--ink)"/><circle cx="${x(pick.robots)}" cy="${y(pick.aside)}" r="5" fill="var(--bar)" stroke="var(--bg)" stroke-width="2"/><circle cx="${x(pick.robots)}" cy="${y(pick.ghost)}" r="5" fill="var(--soft)" stroke="var(--bg)" stroke-width="2"/>` : '');
  $('tip').textContent = pick ? `${pick.robots} robots: ${Math.round(pick.aside)} deliveries per 100 steps, or ${Math.round(pick.ghost)} with no traffic.` : 'Point at the chart for exact numbers.';
  svg.onpointermove = e => { const v = (e.clientX - svg.getBoundingClientRect().left - L) / (w - L - 14) * 100; fleet(F.reduce((a, b) => Math.abs(b.robots - v) < Math.abs(a.robots - v) ? b : a)); };
  svg.onpointerleave = () => fleet();
}

// ---- Start, keeping the settings when the page is updated
const fields = ['how-a', 'how-b', 'robots', 'pace', 'speed', 'move'], hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ seed, set: fields.map(f => $(f).value) }));
const start = d => { if (d && d.set) { seed = d.seed; fields.forEach((f, i) => { $(f).value = d.set[i]; }); } refresh(); restart(500); requestAnimationFrame(t => { last = t; frame(t); }); };
new ResizeObserver(() => { base = {}; if (sims.length) draw(); }).observe($('floors'));
new ResizeObserver(() => fleet()).observe($('fleet'));
new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refresh);
if (hot && hot.ready) hot.ready(start); else start();
}

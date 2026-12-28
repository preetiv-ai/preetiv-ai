{
const $ = id => document.getElementById(id);
const whole = n => Math.round(n).toLocaleString('en-NZ');
const near = n => whole(Math.round(n / 100) * 100);
let data, cells = [], bushMap, place = 0, year = 0;

const PHOTOS = [
  ['ita', 'Native bush blown down', 'Cyclone Ita, 2014, inland West Coast'],
  ['pine', 'Planted trees harvested', '2021, Wairarapa. The map calls this native bush.'],
  ['slip', 'Native bush lost to a landslide', '2019, near Fox Glacier'],
  ['mine', 'Native bush cleared to bare ground', '2022, West Coast'],
  ['spray', 'Trees browned and dead', '2020, Māhia. Looks sprayed, but the photo can’t prove it.'],
  ['pasture', 'Native bush turned to pasture', '2019, Māhia'],
  ['standing', 'Flagged, but still standing', '2018, near Dunedin'],
];
const SPLIT = [
  ['planted_cut', 'planted trees harvested or felled', '#b9a7e8', '#1c1433'],
  ['native_lost', 'native bush that really went', '#ffd23f', '#2b2100'],
  ['still_standing', 'trees still standing in the later photo', '#2f6b4f', '#fff'],
  ['unclear', 'could not tell', '#8b978f', '#0d1a14'],
];

function drawMap() {
  const c = $('map'), ratio = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
  c.width = w * ratio; c.height = h * ratio;
  const g = c.getContext('2d');
  g.scale(ratio, ratio);
  g.drawImage(bushMap, 0, 0, w, h);
  const [west, south, east, north] = data.box, sx = w * data.cell / (east - west), sy = h * data.cell / (north - south);
  const sums = new Map();
  for (const [x, y, t, bush, pine] of cells) {
    if (year && t !== year) continue;
    const key = x * 1000 + y, s = sums.get(key) || [x, y, 0, 0];
    s[2] += bush; s[3] += pine; sums.set(key, s);
  }
  const grow = year ? 0.42 : 0.2, size = w / 560;
  for (const [on, i, colour] of [[$('showPine').checked, 3, '185,167,232'], [$('showBush').checked, 2, '255,210,63']]) {
    if (!on) continue;
    g.fillStyle = `rgba(${colour},.78)`;
    for (const s of sums.values()) {
      if (s[i] < 1) continue;
      g.beginPath();
      g.arc((s[0] + .5) * sx, (s[1] + .5) * sy, Math.min(Math.max(Math.sqrt(s[i]) * grow, .7), 9) * size, 0, 7);
      g.fill();
    }
  }
  $('mapnote').textContent = `Green is native bush. Bigger dots mean more hectares flagged, ${year ? 'in ' + (2000 + year) : '2001 to 2025'}, whole country.`;
}

function drawChart() {
  const svg = $('chart'), w = svg.clientWidth, h = 170, p = data.places[place], base = h - 22, left = 56;
  const top = Math.max(...p.bush.map((b, i) => b + p.pine[i]), 1), step = (w - left) / 25, scale = v => v / top * (base - 14);
  const mag = 10 ** Math.floor(Math.log10(top)), tick = [5, 2, 1, .5].map(k => k * mag).find(t => t <= top) || top;
  let out = `<line x1="${left}" x2="${w}" y1="${base - scale(tick)}" y2="${base - scale(tick)}" stroke="#35594a"/><text x="${left - 6}" y="${base - scale(tick) + 4}" text-anchor="end">${whole(tick)}</text><text x="${left - 6}" y="${base}" text-anchor="end">0 ha</text>`;
  p.bush.forEach((b, i) => {
    const x = left + i * step, dim = year && year !== i + 1 ? .3 : 1, hb = scale(b), hp = scale(p.pine[i]);
    out += `<g opacity="${dim}"><rect x="${x + 1}" y="${base - hb}" width="${step - 2}" height="${hb}" fill="#ffd23f"/><rect x="${x + 1}" y="${base - hb - hp}" width="${step - 2}" height="${hp}" fill="#b9a7e8"/></g>`;
    out += `<rect class="hit" data-y="${i + 1}" x="${x}" y="0" width="${step}" height="${base}"><title>${2001 + i}: ${whole(b)} ha looked native, ${whole(p.pine[i])} ha looked planted</title></rect>`;
    if (i % 6 === 0) out += `<text x="${x + step / 2}" y="${h - 4}" text-anchor="${i === 24 ? 'end' : 'middle'}">${2001 + i}</text>`;
  });
  svg.innerHTML = out;
}

function figures() {
  const p = data.places[place], pick = a => year ? a[year - 1] : a.reduce((s, v) => s + v, 0);
  $('fBush').textContent = whole(pick(p.bush));
  $('fPine').textContent = whole(pick(p.pine));
}

function refresh() { $('year').value = year; figures(); drawChart(); drawMap(); }

function photos() {
  $('pairs').innerHTML = PHOTOS.map(([f, title, where]) => `<figure><div class="shots"><img src="img/${f}-before.jpg" alt="Before: ${title}"><img src="img/${f}-after.jpg" alt="After: ${title}"></div><figcaption><b>${title}</b><br><span>${where}</span></figcaption></figure>`).join('');
}

function split() {
  const e = data.aerial.estimate_2013_2025, all = data.aerial.flagged_ha;
  $('split').innerHTML = SPLIT.map(([k, label, bg, ink]) => `<div style="width:${e[k][0] / all * 100}%;background:${bg};color:${ink}"><b>${Math.round(e[k][0] / all * 100)}%</b><small>${label}</small><small>${near(e[k][0])} ha<br>(${near(e[k][1])} to ${near(e[k][2])})</small></div>`).join('');
  const c = data.classifier, [right, seen] = data.aerial.classifier_agrees_with_photos;
  $('clf').textContent = `On places held back from training, the classifier matched the map for ${Math.round(c.native_right * 100)}% of native pixels and ${Math.round(c.planted_right * 100)}% of planted ones. Among flagged spots with a clear photo it was right on the tree type ${right} times out of ${seen}.`;
}

function fire(show) {
  $('fireImg').src = `img/fire-${show === 'fBefore' ? 'before' : 'after'}.jpg`;
  $('fireMark').hidden = show !== 'fFound';
  for (const id of ['fBefore', 'fAfter', 'fFound']) $(id).setAttribute('aria-pressed', id === show);
}

photos();
for (const id of ['fBefore', 'fAfter', 'fFound']) $(id).addEventListener('click', () => fire(id));
bushMap = new Image();
const ready = new Promise((ok, no) => { bushMap.onload = ok; bushMap.onerror = no; });
bushMap.src = 'bush.png';
Promise.all([fetch('data.json').then(r => r.json()), fetch('cells.csv').then(r => r.text()), ready]).then(([d, csv]) => {
  data = d;
  cells = csv.trim().split('\n').slice(1).map(line => line.split(',').map(Number));
  data.places.forEach((p, i) => $('place').add(new Option(p.name, i)));
  $('year').add(new Option('All years, 2001 to 2025', 0));
  for (let y = 25; y > 0; y--) $('year').add(new Option(2000 + y, y));
  $('place').addEventListener('change', e => { place = +e.target.value; refresh(); });
  $('year').addEventListener('change', e => { year = +e.target.value; refresh(); });
  for (const id of ['showBush', 'showPine']) $(id).addEventListener('change', drawMap);
  $('chart').addEventListener('click', e => { const y = +e.target.dataset?.y; if (y) { year = year === y ? 0 : y; refresh(); } });
  split();
  refresh();
  const watch = new ResizeObserver(refresh);
  watch.observe($('map'));
}).catch(() => { $('mapnote').textContent = 'The map data did not load. Reload the page to try again.'; });
}

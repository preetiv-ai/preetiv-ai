{
const $ = id => document.getElementById(id);
const { width: W, height: H, cell, box, dates } = DATA;
const view = $('view'), ctx = view.getContext('2d');
view.width = W; view.height = H;

$('dates').innerHTML = dates.map((d, i) =>
  `<label><input type="checkbox" id="d${i}" checked><span>${d.date}<small>${Math.round(d.clear * 100)}% clear</small></span></label>`).join('');

const fires = [['Lake Ōhau', 3481], ['Tongariro', 2864], ['Pigeon Valley', 1590], ['Port Hills', 449]];
$('bars').innerHTML = '<h3>Burned hectares, the same from both</h3>' + fires.map(([n, v]) =>
  `<div>${n}<b>${v.toLocaleString('en-NZ')}</b><i style="width:${v / 34.81}%"></i></div>`).join('');

function pixels(src) {
  return new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      done(x.getImageData(0, 0, W, H).data);
    };
    img.onerror = fail;
    img.src = src;
  });
}

let layers = [], joined, clear;

function join() {
  const useMask = $('mask').checked, middle = $('joinM').checked;
  const on = layers.filter((_, i) => $('d' + i).checked);
  joined = new ImageData(W, H); clear = new Uint8Array(W * H);
  const out = joined.data, v = [];
  for (let p = 0, q = 0; p < W * H; p++, q += 4) {
    const seen = on.filter(l => !useMask || l.mask[q] > 127);
    out[q + 3] = 255;
    if (!seen.length) { out[q] = 214; out[q + 1] = 64; out[q + 2] = 92; continue; }
    clear[p] = 1;
    for (let b = 0; b < 3; b++) {
      if (!middle) { out[q + b] = seen[0].image[q + b]; continue; }
      v.length = 0;
      for (const l of seen) v.push(l.image[q + b]);
      v.sort((a, b) => a - b);
      const m = v.length >> 1;
      out[q + b] = v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
    }
  }
}

function draw() {
  const size = +$('size').value, least = +$('clear').value / 100;
  $('sizeO').textContent = `${size} cells, ${(size * cell / 1000).toFixed(1)} km`;
  $('clearO').textContent = `${$('clear').value}%`;
  ctx.putImageData(joined, 0, 0);
  const total = clear.reduce((a, b) => a + b, 0) / clear.length;
  const count = dates.filter((_, i) => $('d' + i).checked).length;
  let text = count ? total === 1 ? 'Every cell has a clear look.' : `${total > .9995 ? 'Over 99.9' : (Math.floor(total * 1000) / 10)}% of cells have a clear look. Pink has none.`
    : 'No dates are switched on.';
  if ($('cut').checked) {
    let kept = 0, all = 0;
    ctx.lineWidth = 2;
    for (let r = 0; r + size <= H; r += size) for (let c = 0; c + size <= W; c += size) {
      let n = 0;
      for (let y = r; y < r + size; y++) for (let x = c; x < c + size; x++) n += clear[y * W + x];
      const share = n / size ** 2, keep = share > 0 && share >= least;
      all++; kept += keep;
      if (!keep) { ctx.fillStyle = 'rgba(4,29,42,.72)'; ctx.fillRect(c, r, size, size); }
      ctx.strokeStyle = keep ? '#f2dfb4' : 'rgba(242,223,180,.35)';
      ctx.strokeRect(c + 1, r + 1, size - 2, size - 2);
    }
    text += ` ${kept} of ${all} tiles kept.`;
  }
  $('stat').textContent = text;
  code(size, least);
}

function code(size, least) {
  const names = dates.filter((_, i) => $('d' + i).checked).map(d => `    "${d.scene}",`).join('\n');
  const middle = $('joinM').checked, mask = $('mask').checked;
  $('code').textContent = `from rasterprep import Grid, sentinel2, ${middle ? 'median' : 'first_clear'}${$('cut').checked ? ', tiles' : ''}

grid = Grid.from_box((${box.join(', ')}), size=${cell})
scenes = [
${names}
]
images = [sentinel2(s, grid${mask ? '' : ', clouds="keep"'}) for s in scenes]
${middle ? 'picture = median(images)' : 'picture, which_date = first_clear(images)'}
picture.save("farewell_spit.tif")${$('cut').checked ? `

for row, col, tile in tiles(picture, size=${size}, clear=${least}):
    tile.save(f"tile_{row}_{col}.tif")` : ''}`;
}

const both = () => { join(); draw(); };
Promise.all(dates.map(async d => ({ image: await pixels(d.image), mask: await pixels(d.mask) }))).then(l => {
  layers = l;
  $('wait').remove();
  both();
  for (const e of document.querySelectorAll('#dates input, [name=join], #mask')) e.addEventListener('change', both);
  for (const id of ['size', 'clear']) $(id).addEventListener('input', () => { $('cut').checked = true; draw(); });
  $('cut').addEventListener('change', draw);
}).catch(() => { $('wait').textContent = 'The images could not be loaded.'; });

$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('code').textContent); $('copy').textContent = 'Copied'; }
  catch { getSelection().selectAllChildren($('code')); $('copy').textContent = 'Selected'; }
  setTimeout(() => { $('copy').textContent = 'Copy'; }, 1500);
});
}

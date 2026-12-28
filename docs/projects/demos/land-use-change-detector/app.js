{
const D = window.DATA, W = 1600, H = 1650, $ = id => document.getElementById(id);
const TYPE = [["Water", "#3f7fd0"], ["Built-up", "#e23b6d"], ["Forest", "#1d7a48"], ["Farmland", "#dfe48a"], ["Felled or just planted", "#c98a4b"]];
const KIND = [null, ["Forest to farmland", "#ff5a1f"], ["Farmland to forest", "#39a0ff"], ["Felled and replanted", "#5fae7b"],
  ["Felled, next use unknown", "#e8b04a"], ["To built-up", "#e23b6d"], null];
const ha = n => (Math.round(n / 100) * 100).toLocaleString("en-NZ") + " ha";
const map = $("map"), ctx = map.getContext("2d");
const photo = [], kinds = [], types = [], typePicture = [];
let changePicture, layer = "change", year = 5, spot = { row: 1010, col: 900 }, view = { x: 0, y: 0, z: 1 }, timer = 0;

const load = async name => createImageBitmap(await (await fetch("maps/" + name)).blob());
function values(bitmap) {
  const c = new OffscreenCanvas(W, H), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0);
  const rgba = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H);
  for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4];
  return out;
}
function paint(codes, table) {
  const c = new OffscreenCanvas(W, H), g = c.getContext("2d"), image = g.createImageData(W, H);
  const pixels = new Uint32Array(image.data.buffer);
  const colours = table.map(t => t ? (255 << 24 | parseInt(t[1].slice(5), 16) << 16 | parseInt(t[1].slice(3, 5), 16) << 8 | parseInt(t[1].slice(1, 3), 16)) >>> 0 : 0);
  for (let i = 0; i < codes.length; i++) pixels[i] = colours[codes[i]] || 0;
  g.putImageData(image, 0, 0);
  return c;
}

function draw() {
  if (!photo[year]) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#0a2016"; ctx.fillRect(0, 0, W, H);
  ctx.setTransform(view.z, 0, 0, view.z, -view.x * view.z, -view.y * view.z);
  ctx.imageSmoothingEnabled = view.z < 3;
  if (layer === "photo") ctx.drawImage(photo[year], 0, 0);
  if (layer === "class" && typePicture[year]) ctx.drawImage(typePicture[year], 0, 0);
  if (layer === "change" && changePicture) {
    ctx.filter = "grayscale(1) brightness(.6)"; ctx.drawImage(photo[5], 0, 0); ctx.filter = "none";
    ctx.drawImage(changePicture, 0, 0);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const x = (spot.col + .5 - view.x) * view.z, y = (spot.row + .5 - view.y) * view.z;
  for (const [w, c] of [[14, "#0f2e20"], [6, "#fff"]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.stroke(); }
}
function look(z, cx = view.x + W / view.z / 2, cy = view.y + H / view.z / 2) {
  z = Math.max(1, Math.min(12, z));
  const w = W / z, h = H / z;
  view = { z, x: Math.max(0, Math.min(W - w, cx - w / 2)), y: Math.max(0, Math.min(H - h, cy - h / 2)) };
  requestAnimationFrame(draw);
}

function controls() {
  for (const l of ["photo", "class", "change"]) $("layer-" + l).setAttribute("aria-pressed", l === layer);
  const fixed = layer === "change";
  document.querySelector(".years").classList.toggle("off", fixed);
  $("year").value = year;
  $("year-now").textContent = fixed ? "2001 to 2021" : D.years[year];
  $("year").setAttribute("aria-valuetext", D.years[year]);
  const rows = layer === "photo" ? [["Forest", "#15552f"], ["Pasture", "#a5e860"], ["Bare or felled", "#f08ad0"], ["Water", "#0a1440"]]
    : (layer === "class" ? TYPE : KIND).filter(Boolean);
  $("key").innerHTML = rows.map(([n, c]) => `<li><i style="background:${c}"></i>${n}</li>`).join("");
}
function setLayer(l) { layer = l; if (l === "change") stop(); controls(); draw(); }
function setYear(y) { year = y; if (layer === "change") layer = "photo"; controls(); draw(); }
function stop() { clearInterval(timer); timer = 0; $("play").textContent = "Play the years"; }

function history() {
  const i = spot.row * W + spot.col, seen = types.map(t => t[i]), kind = kinds[0][i];
  $("history").innerHTML = D.years.map((y, k) => `<li><canvas width="60" height="60"></canvas><i style="background:${TYPE[seen[k]][1]}"></i><b>${y}</b>${TYPE[seen[k]][0]}</li>`).join("");
  document.querySelectorAll("#history canvas").forEach((c, k) => {
    const g = c.getContext("2d");
    g.drawImage(photo[k], spot.col - 30, spot.row - 30, 60, 60, 0, 0, 60, 60);
    g.strokeStyle = "#fff"; g.strokeRect(27.5, 27.5, 6, 6);
  });
  $("spot-note").textContent = `${KIND[kind] ? KIND[kind][0] : "No change of use"} from 2001 to 2021. Each picture is 1.8 km wide. Click the map to try another spot.`;
}
function pick(row, col) {
  spot = { row: Math.max(0, Math.min(H - 1, Math.floor(row))), col: Math.max(0, Math.min(W - 1, Math.floor(col))) };
  if (kinds[0] && types.length === 6) history();
  draw();
}

let drag = null;
const place = e => { const r = map.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
map.addEventListener("pointerdown", e => { const [x, y] = place(e); drag = { x, y, vx: view.x, vy: view.y, moved: false }; });
map.addEventListener("pointermove", e => {
  if (!drag) return;
  const [x, y] = place(e);
  if (Math.hypot(x - drag.x, y - drag.y) > 14) { if (!drag.moved) map.setPointerCapture(e.pointerId); drag.moved = true; }
  if (drag.moved) look(view.z, drag.vx - (x - drag.x) / view.z + W / view.z / 2, drag.vy - (y - drag.y) / view.z + H / view.z / 2);
});
map.addEventListener("pointerup", e => {
  if (drag && !drag.moved) { const [x, y] = place(e); pick(view.y + y / view.z, view.x + x / view.z); }
  drag = null;
});
map.addEventListener("pointercancel", () => { drag = null; });
map.addEventListener("dblclick", e => { const [x, y] = place(e); look(view.z * 2, view.x + x / view.z, view.y + y / view.z); });
map.addEventListener("keydown", e => {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (step) { e.preventDefault(); pick(spot.row + step[1] * 60 / view.z, spot.col + step[0] * 60 / view.z); look(view.z, spot.col, spot.row); }
  if (e.key === "+" || e.key === "=") look(view.z * 1.6, spot.col, spot.row);
  if (e.key === "-") look(view.z / 1.6);
});
$("zoom-in").onclick = () => look(view.z * 1.6, spot.col, spot.row);
$("zoom-out").onclick = () => look(view.z / 1.6);
for (const l of ["photo", "class", "change"]) $("layer-" + l).onclick = () => setLayer(l);
$("year").oninput = e => { stop(); setYear(+e.target.value); };
$("play").onclick = () => {
  if (timer) return stop();
  $("play").textContent = "Pause";
  setYear(0);
  timer = setInterval(() => year < 5 ? setYear(year + 1) : stop(), 1300);
};

$("ticks").innerHTML = D.years.map(y => `<span>${y}</span>`).join("");
const bar = (name, value, max, colour) => `<div><b>${name}</b><span>${ha(value)}</span><u><s style="width:${value / max * 100}%;--c:${colour}"></s></u></div>`;
const change = D.areas.change["2001-2021"], got = D.conversion, top = Math.max(...Object.values(got));
$("bars").innerHTML = Object.keys(got).slice(1).map((y, k) => bar(`${Object.keys(got)[k]} to ${y}`, got[y], top, "#f0561d")).join("");
$("kinds").innerHTML = D.kinds.map((n, k) => KIND[k] && bar(KIND[k][0], change[n], change["felled and replanted"], KIND[k][1])).filter(Boolean).join("");
const WORD = { F: "forest", P: "farmland", C: "felled", B: "built-up", Y: "young trees" };
$("pairs").innerHTML = D.pairs.map(p => `<figure><div><img src="photos/${p.id}-old.jpg" alt="Aerial photo from about 2001 showing ${WORD[p.photos[0]]}" loading="lazy"><img src="photos/${p.id}-new.jpg" alt="Aerial photo from about 2021 showing ${WORD[p.photos[1]]}" loading="lazy"></div>
  <figcaption><b>${p.right ? "Right" : "Wrong"}: map says ${p.stratum}</b>Photos show ${WORD[p.photos[0]]}, then ${WORD[p.photos[1]]}.<br><button data-row="${p.row}" data-col="${p.col}">Show on map</button></figcaption></figure>`).join("");
$("pairs").onclick = e => { const b = e.target.closest("button"); if (b) { pick(+b.dataset.row, +b.dataset.col); look(5, spot.col, spot.row); map.scrollIntoView({ block: "center" }); } };

async function start() {
  let done = 0;
  const get = async name => { const b = await load(name); $("status").textContent = `Loading maps, ${++done} of 13`; return b; };
  await Promise.all([get("change.png").then(b => { kinds[0] = values(b); changePicture = paint(kinds[0], KIND); }),
    ...D.years.flatMap((y, k) => [get(`photo-${y}.jpg`).then(b => { photo[k] = b; if (k === 5) draw(); }),
      get(`class-${y}.png`).then(b => { types[k] = values(b); typePicture[k] = paint(types[k], TYPE); })])]);
  $("status").textContent = "";
  draw(); history();
}
controls();
start().catch(() => { $("status").textContent = "The maps did not load. Open this page through a web server, or reload."; });
}

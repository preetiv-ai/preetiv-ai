"use strict";
const D = window.SEAGRASS, W = D.width, H = D.height, C = D.check;
const $ = id => document.getElementById(id);
const num = v => Math.round(v).toLocaleString("en-NZ");
const near = (v, step) => (Math.round(v / step) * step).toLocaleString("en-NZ");
const pct = v => Math.round(v * 100) + "%";
const LAYERS = [
  {key: "gain", name: "Gained", css: "var(--gain)", rgb: [74, 155, 245], on: true},
  {key: "loss", name: "Lost", css: "var(--loss)", rgb: [240, 112, 46], on: true},
  {key: "kept", name: "Seagrass in both", one: "Seagrass", css: "var(--kept)", rgb: [143, 214, 160], on: true}];
let from = D.from, to = D.to, bits, part, extent, counts, picked = null;

// ---------- words that come from the results
$("lead").textContent = `Satellite maps show about ${near(D.hectares[to], 10)} hectares in the 2026 summer, up from ${near(D.hectares[from], 10)} in 2021. After correcting for mistakes found in aerial photos, the true change could be anything from ${near(-C.net_hectares[1], 100)} hectares lost to ${near(C.net_hectares[2], 100)} gained.`;
$("trust").textContent = `The change map was compared with aerial photos at ${C.spots} spots the model had never seen. It is good at saying where seagrass is in one summer, and weaker at saying what changed: about six in ten squares marked as gained or lost really were, and it finds well under half of all real change.`;
const range = (k, f) => `${f(C[k][0])} <span class="soft">(${f(C[k][1])} to ${f(C[k][2])})</span>`;
$("accuracy").innerHTML = `<thead><tr><th scope="col">Checked against photos</th><th scope="col">Best estimate (95% range)</th></tr></thead><tbody>` + [
  ["2021 map is right", range("right_2021", pct)], ["2026 map is right", range("right_2026", pct)],
  ["Marked as gained, and really gained", range("gain_right", pct)], ["Marked as lost, and really lost", range("loss_right", pct)],
  ["Share of real gain that was found", range("gain_found", pct)], ["Share of real loss that was found", range("loss_found", pct)],
  ["Seagrass in 2021 after correction, hectares", range("hectares_2021", v => near(v, 100))], ["Seagrass in 2026 after correction, hectares", range("hectares_2026", v => near(v, 100))],
].map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td></tr>`).join("") + "</tbody>";
$("photos").innerHTML = D.photos.map((p, i) => {
  const right = (p.mapped === "gain") === (p.after >= 25 && p.before < 25);
  const said = {gain: "gained", loss: "lost"}[p.mapped];
  return `<figure><div class="pair">${[[D.from, p.before], [D.to, p.after]].map(([y, c]) => `<div><img src="photo-${p.n}-${y}.jpg" alt="Aerial photo, ${y} summer: about ${c}% seagrass in the box" loading="lazy"></div>`).join("")}<span>${D.from}: ${p.before}% cover</span><span>${D.to}: ${p.after}% cover</span></div>
  <figcaption>${p.part}. ${right ? `Mapped as ${said}, and it was.` : `Mapped as ${said}, but seagrass was there in both summers.`}</figcaption><button data-photo="${i}">Show on the map</button></figure>`;
}).join("");

// ---------- yearly line
function drawLine() {
  const box = $("line"), w = Math.max(box.clientWidth, 280), h = 250, L = 44, R = 14, T = 12, B = 28, top = 5000;
  const x = i => L + i * (w - L - R) / (D.years.length - 1), y = v => T + (1 - v / top) * (h - T - B);
  const v = D.years.map(k => D.hectares[k]);
  let s = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Line chart of mapped seagrass hectares by summer. The table below holds the numbers.">`;
  for (let t = 0; t <= top; t += 1000) s += `<line x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${num(t)}</text>`;
  D.years.forEach((k, i) => { s += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle">${k}</text>`; });
  s += `<polyline points="${v.map((a, i) => x(i) + "," + y(a)).join(" ")}" fill="none" stroke="var(--kept)" stroke-width="2.5" stroke-linejoin="round"/>`;
  v.forEach((a, i) => { s += `<circle cx="${x(i)}" cy="${y(a)}" r="4.5" fill="var(--kept)" stroke="var(--page)" stroke-width="2"/>`; });
  s += `<rect x="${x(3) - 5}" y="${y(3740) - 5}" width="10" height="10" transform="rotate(45 ${x(3)} ${y(3740)})" fill="var(--ink)" stroke="var(--page)" stroke-width="2"/>`;
  s += `<text x="${x(3)}" y="${y(3740) - 14}" text-anchor="middle" style="fill:var(--ink)">Council survey 3,740</text>`;
  s += `<text x="${x(7)}" y="${y(v[7]) + 44}" text-anchor="end" style="fill:var(--ink)">This map ${num(v[7])}</text>`;
  s += `<line id="cross" y1="${T}" y2="${h - B}" stroke="var(--soft)" visibility="hidden"/></svg><div class="tip" id="tip"></div>`;
  box.innerHTML = s;
  const svg = box.firstChild, tip = $("tip"), cross = $("cross");
  svg.onpointermove = e => {
    const px = (e.clientX - svg.getBoundingClientRect().left) * w / svg.clientWidth;
    const i = Math.max(0, Math.min(7, Math.round((px - L) / (w - L - R) * 7)));
    cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
    tip.textContent = `${D.years[i]}: ${num(v[i])} ha`; tip.style.display = "block";
    tip.style.left = Math.max(60, Math.min(w - 60, x(i))) + "px"; tip.style.top = y(v[i]) - 30 + "px";
  };
  svg.onpointerleave = () => { tip.style.display = "none"; cross.setAttribute("visibility", "hidden"); };
}
$("yearly").innerHTML = `<thead><tr><th scope="col">Summer</th><th scope="col">Mapped hectares</th></tr></thead><tbody>${D.years.map(y => `<tr><th scope="row">${y}</th><td>${num(D.hectares[y])}</td></tr>`).join("")}</tbody>`;

// ---------- map
const canvas = $("map"), ctx = canvas.getContext("2d"), paint = document.createElement("canvas");
paint.width = W; paint.height = H;
const back = new Image();
let view = {k: 1, x: 0, y: 0}, fit = 1, queued = false;

async function unpack(text) {
  const raw = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
function state(i) {
  if (!part[i]) return -1;
  const a = bits[i] >> (from - D.years[0]) & 1, b = bits[i] >> (to - D.years[0]) & 1;
  return a && b ? 2 : b ? 0 : a ? 1 : 3;
}
function recount() {
  counts = D.parts.map(() => [0, 0, 0, 0]);
  const image = paint.getContext("2d").createImageData(W, H), px = new Uint32Array(image.data.buffer);
  const colour = LAYERS.map(l => l.on ? (255 << 24 | l.rgb[2] << 16 | l.rgb[1] << 8 | l.rgb[0]) >>> 0 : 0);
  for (let i = 0; i < part.length; i++) {
    if (!part[i]) continue;
    const s = state(i);
    counts[part[i] - 1][s]++;
    if (s < 3) px[i] = colour[s];
  }
  paint.getContext("2d").putImageData(image, 0, 0);
  words(); redraw();
}
function words() {
  const sum = s => counts.reduce((t, c) => t + c[s], 0) / 100, same = from === to;
  $("layers").innerHTML = LAYERS.map((l, i) => same && i < 2 ? "" : `<li><button data-layer="${i}" aria-pressed="${l.on}"><span class="box" style="--c:${l.css}"><svg viewBox="0 0 12 12"><path d="M2 6.5 5 9.5 10 3" fill="none" stroke="var(--page)" stroke-width="2"/></svg></span><span class="n">${same ? l.one : l.name}</span><b>${num(sum(i))} <small>ha</small></b></button></li>`).join("");
  $("checked").textContent = same ? `Everything the model maps as seagrass in the ${from} summer.`
    : from === D.from && to === D.to ? "These are mapped areas, before correction. Real gain and loss were probably both larger, because the map misses much of it."
    : "Only the change from 2021 to 2026 was checked against aerial photos, so treat other pairs of summers with more care.";
  const big = Math.max(1, ...counts.flatMap(c => [c[0], c[1]]));
  const bar = v => `<div class="bar"><i style="width:${v / big * 62}%"></i><span>${num(v / 100)}</span></div>`;
  $("partshead").textContent = same ? "Choose two different summers to see change by area"
    : from === D.from && to === D.to ? "Gains in the middle of the harbour, losses at the northern end and off Ōtūmoetai" : `Change by area, ${from} to ${to}`;
  const keep = document.activeElement && document.activeElement.dataset.part;
  $("parts").innerHTML = D.parts.map((n, i) => `<tr><th scope="row"><button data-part="${i}">${n}</button></th><td class="l">${bar(counts[i][1])}</td><td class="g">${bar(counts[i][0])}</td></tr>`).join("");
  if (keep) document.querySelector(`[data-part="${keep}"]`).focus();
}
function redraw() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
function draw() {
  queued = false;
  const r = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
  ctx.setTransform(r, 0, 0, r, 0, 0); ctx.fillStyle = "#1d2021"; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.translate(view.x, view.y); ctx.scale(view.k, view.k);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  if (back.naturalWidth) ctx.drawImage(back, 0, 0, W, H);
  ctx.imageSmoothingEnabled = view.k * r < 1; ctx.drawImage(paint, 0, 0);
  ctx.restore();
  ctx.font = "600 13px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.lineJoin = "round";
  for (const [name, x, y] of D.labels) {
    const half = ctx.measureText(name).width / 2 + 6, sx = view.x + x * view.k, sy = view.y + y * view.k;
    if (sx < 0 || sx > w || sy < 12 || sy > h) continue;
    const at = Math.max(half, Math.min(w - half, sx));
    ctx.strokeStyle = "rgba(20,24,25,.85)"; ctx.strokeText(name, at, sy); ctx.fillStyle = "#f1f5f5"; ctx.fillText(name, at, sy);
  }
  if (picked) {
    const x = view.x + (picked.c + .5) * view.k, y = view.y + (picked.r + .5) * view.k;
    for (const [c, l] of [["#111", 5], ["#fff", 2.5]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
  }
  const metres = [100, 200, 500, 1000, 2000, 5000].reverse().find(m => m / 10 * view.k <= 110) || 100, len = metres / 10 * view.k;
  ctx.strokeStyle = "#f1f5f5"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, h - 22); ctx.lineTo(14, h - 16); ctx.lineTo(14 + len, h - 16); ctx.lineTo(14 + len, h - 22); ctx.stroke();
  ctx.textAlign = "left"; ctx.lineWidth = 3; ctx.fillStyle = "#f1f5f5"; ctx.strokeStyle = "rgba(20,24,25,.85)";
  const scale = metres >= 1000 ? metres / 1000 + " km" : metres + " m"; ctx.strokeText(scale, 14, h - 28); ctx.fillText(scale, 14, h - 28);
  canvas.classList.toggle("zoomed", view.k > fit * 1.01);
}
function limit() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  view.k = Math.max(fit, Math.min(8, view.k));
  const free = (size, room, at) => size <= room ? (room - size) / 2 : Math.max(room - size, Math.min(0, at));
  view.x = free(W * view.k, w, view.x); view.y = free(H * view.k, h, view.y);
}
function whole() { fit = Math.min(canvas.clientWidth / W, canvas.clientHeight / H); view = {k: fit, x: 0, y: 0}; limit(); redraw(); }
function zoom(f, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
  const k = Math.max(fit, Math.min(8, view.k * f));
  view.x = x - (x - view.x) * k / view.k; view.y = y - (y - view.y) * k / view.k; view.k = k; limit(); redraw();
}
function go(x0, y0, x1, y1) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  view.k = Math.min(w / (x1 - x0), h / (y1 - y0)); view.k = Math.max(fit, Math.min(8, view.k));
  view.x = w / 2 - (x0 + x1) / 2 * view.k; view.y = h / 2 - (y0 + y1) / 2 * view.k; limit(); redraw();
  const box = $("mapbox").getBoundingClientRect();
  if (box.top < 0 || box.bottom > innerHeight) $("mapbox").scrollIntoView({block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"});
}
function pick(c, r) {
  const i = r * W + c, s = c >= 0 && r >= 0 && c < W && r < H ? state(i) : -1;
  picked = c >= 0 && r >= 0 && c < W && r < H ? {c, r} : null;
  if (s < 0) { $("spot").innerHTML = "<strong>Not mapped</strong>This spot is land, open sea or too deep to see the bottom."; return redraw(); }
  const word = from === to ? (s === 2 ? `Seagrass in ${from}` : `No seagrass in ${from}`) : [`Gained by ${to}`, `Lost by ${to}`, "Seagrass in both summers", "No seagrass in either summer"][s];
  $("spot").innerHTML = `<strong>${word}</strong>${D.parts[part[i] - 1]}<ul class="hist">${D.years.map((y, n) => { const on = bits[i] >> n & 1; return `<li class="${on ? "on" : ""}" aria-label="${y}: ${on ? "seagrass" : "none"}"><i></i>${String(y).slice(2)}</li>`; }).join("")}</ul>Filled means seagrass that summer, ${D.years[0]} to ${D.years[7]}.`;
  redraw();
}

const fingers = new Map(); let moved = 0, gap = 0;
const local = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, local(e)); if (fingers.size === 1) moved = 0; gap = 0; });
canvas.addEventListener("pointermove", e => {
  if (!fingers.has(e.pointerId)) return;
  const old = fingers.get(e.pointerId), now = local(e); fingers.set(e.pointerId, now);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (gap) zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    gap = d; moved = 99; return;
  }
  moved += Math.hypot(now[0] - old[0], now[1] - old[1]);
  if (moved > 5) { canvas.classList.add("drag"); view.x += now[0] - old[0]; view.y += now[1] - old[1]; limit(); redraw(); }
});
const lift = e => {
  if (e.type === "pointerup" && fingers.size === 1 && moved <= 5 && bits) { const [x, y] = local(e); pick(Math.floor((x - view.x) / view.k), Math.floor((y - view.y) / view.k)); }
  fingers.delete(e.pointerId); gap = 0; canvas.classList.remove("drag");
};
canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
canvas.addEventListener("dblclick", e => zoom(2, ...local(e)));
canvas.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY / 200), ...local(e)); }, {passive: false});
canvas.addEventListener("keydown", e => {
  const step = {ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60]}[e.key];
  if (step) { view.x += step[0]; view.y += step[1]; limit(); redraw(); }
  else if (e.key === "+" || e.key === "=") zoom(1.5); else if (e.key === "-") zoom(1 / 1.5); else return;
  e.preventDefault();
});
$("in").onclick = () => zoom(1.7); $("out").onclick = () => zoom(1 / 1.7); $("all").onclick = whole;

// ---------- controls
for (const id of ["from", "to"]) {
  $(id).innerHTML = D.years.map(y => `<option>${y}</option>`).join(""); $(id).value = id === "from" ? from : to;
  $(id).onchange = () => {
    from = +$("from").value; to = +$("to").value;
    if (from > to) { if (id === "from") to = from; else from = to; $("from").value = from; $("to").value = to; }
    recount(); if (picked) pick(picked.c, picked.r);
  };
}
$("layers").onclick = e => {
  const b = e.target.closest("[data-layer]"); if (!b) return;
  LAYERS[b.dataset.layer].on = !LAYERS[b.dataset.layer].on; recount(); document.querySelector(`[data-layer="${b.dataset.layer}"]`).focus();
};
$("parts").onclick = e => { const b = e.target.closest("[data-part]"); if (b) go(...extent[b.dataset.part]); };
$("photos").onclick = e => { const b = e.target.closest("[data-photo]"); if (!b) return; const p = D.photos[b.dataset.photo]; from = D.from; to = D.to; $("from").value = from; $("to").value = to; recount(); go(p.x - 90, p.y - 90, p.x + 90, p.y + 90); pick(p.x, p.y); };

new ResizeObserver(() => { const small = view.k <= fit * 1.01; fit = Math.min(canvas.clientWidth / W, canvas.clientHeight / H); if (small) whole(); else { limit(); redraw(); } }).observe(canvas);
new ResizeObserver(drawLine).observe($("line").parentElement);
drawLine(); whole();
back.onload = redraw; back.src = "harbour.jpg";
Promise.all([unpack(D.bits), unpack(D.part)]).then(([b, p]) => {
  bits = b; part = p;
  extent = D.parts.map(() => [W, H, 0, 0]);
  for (let r = 0, i = 0; r < H; r++) for (let c = 0; c < W; c++, i++) if (part[i]) {
    const e = extent[part[i] - 1]; if (c < e[0]) e[0] = c; if (r < e[1]) e[1] = r; if (c > e[2]) e[2] = c; if (r > e[3]) e[3] = r;
  }
  $("spot").textContent = "Choose any spot on the map to see its history, summer by summer.";
  recount();
}).catch(() => { $("spot").textContent = "This browser can't open the map data. Please try a current version of Chrome, Safari, Firefox or Edge."; });

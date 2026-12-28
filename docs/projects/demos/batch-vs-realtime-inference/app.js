{
const $ = id => document.getElementById(id);
const {offline, live: liveRuns} = RESULTS;
const START = 60; // seconds for a cloud machine to boot and load the model, an assumption
const {one, joined, similar} = liveRuns.modes, job = offline.job;
const row = (size, sorted) => offline.table.find(r => r.batch === size && r.sorted === sorted);
const num = n => Math.round(n).toLocaleString("en-US");
const short = n => n >= 1e6 ? +(n / 1e6).toPrecision(2) + "m" : n >= 1e3 ? +(n / 1e3).toPrecision(2) + "k" : String(+n.toPrecision(2));
const cash = n => n < 10 ? "$" + n.toFixed(2) : "$" + num(n);
const secs = ms => (ms / 1000).toFixed(ms < 1000 ? 2 : 1) + " seconds";
const plural = (n, w) => `${num(n)} ${w}${n === 1 ? "" : "s"}`;
const volume = () => +(10 ** +$("vol").value).toPrecision(2);

$("limit").innerHTML = [150, 200, 300, 500].map(l => `<option value="${l}"${l === 300 ? " selected" : ""}>${l / 1000} seconds</option>`).join("");

function costs(perDay) {
  const safe = safeRate(one.loads, +$("limit").value);
  return {
    safe,
    live: safe && live({perDay, peak: +$("peak").value, safe, price: +$("price").value, least: +$("least").value, scale: $("scale").checked}),
    batch: batch({perDay, used: $("used").value / 100, perSec: job.per_s, startup: START, runs: +$("runs").value,
      price: +($("spot").checked ? $("spotPrice") : $("price")).value})
  };
}

// A small line chart. Lines are [{name, color, points: [[x, y]], dash}]; `pick` reports the nearest x.
function chart(svg, {lines, x, y, xTicks, yTicks, xText, yText, xName, mark, dots, pick, left = 46}) {
  const w = svg.clientWidth, h = svg.clientHeight, r = 14, t = 14, b = 44;
  if (!w) return;
  const scale = ([lo, hi, log], a, z) => v => { const f = log ? Math.log10 : n => n; return a + (f(v) - f(lo)) / (f(hi) - f(lo)) * (z - a); };
  const X = scale(x, left, w - r), Y = scale(y, h - b, t);
  let s = yTicks.map(v => `<line x1="${left}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${left - 8}" y="${Y(v) + 4}" text-anchor="end">${yText(v)}</text>`).join("")
    + xTicks.map(v => `<text x="${X(v)}" y="${h - b + 19}" text-anchor="middle">${xText(v)}</text>`).join("")
    + `<text x="${(left + w - r) / 2}" y="${h - 4}" text-anchor="middle">${xName}</text>`;
  const top = lines[0].points;
  s += `<line id="${svg.id}Hair" y1="${t}" y2="${h - b}" stroke="var(--plain)" visibility="hidden"/>`;
  for (const l of lines) {
    s += `<polyline fill="none" stroke="${l.color}" stroke-width="2.5" stroke-linejoin="round" ${l.dash ? 'stroke-dasharray="6 5"' : ""} points="${l.points.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>`;
    if (dots) s += l.points.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4.5" fill="${l.color}" stroke="var(--dot)" stroke-width="2"/>`).join("");
    if (l.at) s += `<text class="name" x="${X(l.at[0]) + (l.at[2] || 0)}" y="${Y(l.at[1]) + (l.at[3] || 0)}" text-anchor="${l.at[4] || "start"}">${l.name}</text>`;
  }
  if (mark) s += mark.map(m => `<circle cx="${X(m[0])}" cy="${Y(m[1])}" r="7" fill="${m[2]}" stroke="var(--bg)" stroke-width="2"/>`).join("");
  svg.innerHTML = s;
  svg.onpointermove = e => {
    const px = e.clientX - svg.getBoundingClientRect().left;
    const xs = [...new Set(lines.flatMap(l => l.points.map(p => p[0])))];
    const near = xs.reduce((a, v) => Math.abs(X(v) - px) < Math.abs(X(a) - px) ? v : a);
    const hair = $(svg.id + "Hair");
    hair.setAttribute("x1", X(near)); hair.setAttribute("x2", X(near)); hair.setAttribute("visibility", "visible");
    pick(near);
  };
  svg.onpointerleave = () => { $(svg.id + "Hair").setAttribute("visibility", "hidden"); pick(null); };
}

function drawCost() {
  const perDay = volume(), now = costs(perDay), runs = +$("runs").value;
  $("volOut").textContent = num(perDay);
  $("usedOut").textContent = $("used").value + "%";
  $("peakOut").textContent = (+$("peak").value).toFixed(1) + "×";
  $("batchCost").textContent = cash(now.batch.cost);
  const length = now.batch.minutes < 90 ? plural(Math.max(1, Math.round(now.batch.minutes)), "minute") : (now.batch.minutes / 60).toFixed(1) + " hours";
  $("batchNote").textContent = `${plural(now.batch.machines, "machine")} for ${length}, ${{1: "once a day", 4: "4 times a day", 24: "every hour"}[runs]}. Answers are up to ${runs === 24 ? "an hour" : 24 / runs + " hours"} old, plus the run.`;
  const xs = Array.from({length: 115}, (_, i) => 10 ** (2 + i * .05)), all = xs.map(v => [v, costs(v)]);
  const batchLine = all.map(([v, c]) => [v, c.batch.cost]);
  let flip = null;
  if (now.live) {
    $("liveCost").textContent = cash(now.live.cost);
    $("liveNote").textContent = `${plural(now.live.machines, "machine")}${$("scale").checked && now.live.machines > +$("least").value ? " at the busiest hour" : " all day"}, using ${Math.max(1, Math.round(now.live.busy * 100))}% of what ${now.live.machines === 1 && !$("scale").checked ? "it" : "they"} can safely take. Every answer is fresh.`;
    const ratio = now.live.cost / now.batch.cost;
    $("say").textContent = ratio >= 1.05 ? `Live costs ${ratio < 10 ? ratio.toFixed(1) : num(ratio)} times as much as batch here.`
      : ratio > .95 ? "Live and batch cost about the same here."
      : `Batch costs ${1 / ratio < 10 ? (1 / ratio).toFixed(1) : num(1 / ratio)} times as much as live here, because it scores ${num(now.batch.scored)} reviews to use ${num(perDay)}.`;
    flip = all.find(([, c]) => c.live.cost < c.batch.cost);
  } else {
    $("liveCost").textContent = "Too slow";
    $("liveNote").textContent = `Even at ${one.loads[0].rate} requests a second, 95% of answers take up to ${secs(one.loads[0].p95)}. Allow a longer wait or use a faster machine.`;
    $("say").textContent = "This machine cannot answer that quickly, however many you run.";
  }
  const resting = () => flip ? `Live becomes the cheaper one from about ${num(+flip[0].toPrecision(2))} a day.` : now.live ? "Batch is cheaper at every volume shown." : "";
  const lines = [{name: "Batch", color: "var(--batch)", points: batchLine}];
  if (now.live) lines.unshift({name: "Live", color: "var(--live)", points: all.map(([v, c]) => [v, c.live.cost])});
  const most = Math.max(...lines.flatMap(l => l.points.map(p => p[1])), 1), least = Math.min(...lines.flatMap(l => l.points.map(p => p[1])).filter(v => v > 0), most / 10);
  const lo = 10 ** Math.floor(Math.log10(least)), hi = 10 ** Math.ceil(Math.log10(most)), yTicks = [];
  for (let v = lo; v <= hi * 1.01; v *= 10) yTicks.push(v);
  // Name each line at its left end, above the higher and below the lower.
  const highFirst = !now.live || lines[0].points[0][1] >= batchLine[0][1];
  lines.forEach(l => l.at = [l.points[0][0], l.points[0][1], 4, (l.name === "Live") === highFirst ? -9 : 19]);
  if ([...lines].every(l => l.points.every(p => p[1] > 0)))
    chart($("cross"), {lines, x: [100, 10 ** 7.7, true], y: [lo, hi, true], xTicks: [100, 1e3, 1e4, 1e5, 1e6, 1e7], yTicks: yTicks.length > 6 ? yTicks.filter((_, i) => i % 2 === 0) : yTicks,
      xText: short, yText: v => "$" + short(v), xName: "Reviews needed a day", left: 52,
      mark: [[perDay, now.batch.cost, "var(--batch)"], ...(now.live ? [[perDay, now.live.cost, "var(--live)"]] : [])],
      pick: v => { const c = v && costs(v); $("crossTip").textContent = c ? `${num(+v.toPrecision(2))} a day: ${c.live ? "live " + cash(c.live.cost) + ", " : ""}batch ${cash(c.batch.cost)} a month.` : resting(); }});
  else $("cross").innerHTML = "";
  $("crossTip").textContent = resting();
}

const modes = [["One at a time", one, "var(--live)"], ["Joined up", joined, "var(--plain)"], ["Joined, similar lengths", similar, "var(--third)"]];
function drawWait() {
  const top = 800, rates = [...new Set(modes.flatMap(m => m[1].loads.map(l => l.rate)))].sort((a, b) => a - b);
  const lines = modes.map(([name, m, color], i) => {
    const pts = [];
    for (const l of m.loads) { if (l.p95 > top) break; pts.push([l.rate, l.p95]); }
    return {name, color, points: pts, dash: i === 1, at: [[14, 400, 0, 24], [8, 691, -8, 0, "end"], [14, 551, 0, -14, "middle"]][i]};
  });
  const rest = "Each point is 600 requests arriving at random. A line stops where waits pass 0.8 seconds or the server cannot keep up.";
  chart($("wait"), {lines, dots: true, x: [4, rates.at(-1) + 1], y: [0, top], xTicks: rates, yTicks: [0, 200, 400, 600, 800], xText: v => v, yText: v => v / 1000, xName: "Requests a second", left: 30,
    pick: r => $("waitTip").textContent = r === null ? rest : `${r} a second: ` + modes.map(([n, m]) => { const l = m.loads.find(l => l.rate === r); return `${n.toLowerCase()} ${l ? secs(l.p95) : "cannot keep up"}`; }).join(", ") + "."});
  $("waitTip").textContent = rest;
}
function drawSize() {
  const sizes = [1, 2, 4, 8, 16, 32], best = Math.max(...offline.table.map(r => r.per_s)), top = Math.ceil(best / 5) * 5;
  const pts = sorted => sizes.map(s => [s, (s === 1 ? row(1, false) : row(s, sorted)).per_s]);
  const a = pts(true), b = pts(false);
  const rest = `Padding is filler added so every review in a batch has the same length. At 32 unsorted it is ${Math.round(row(32, false).padding * 100)}% of the work.`;
  chart($("size"), {dots: true, x: [1, 32, true], y: [0, top], xTicks: sizes, yTicks: Array.from({length: top / 5 + 1}, (_, i) => i * 5), xText: v => v, yText: v => v, xName: "Reviews per batch", left: 30,
    lines: [{name: "Sorted by length", color: "var(--batch)", points: a, at: [32, a[5][1], 0, -14, "end"]}, {name: "In the order they came", color: "var(--plain)", points: b, dash: true, at: [32, b[5][1], 0, 24, "end"]}],
    pick: s => { $("sizeTip").textContent = s === null ? rest : s === 1 ? `One at a time: ${row(1, false).per_s} a second.` : `${s} at a time: ${row(s, true).per_s} a second sorted, ${row(s, false).per_s} unsorted. Padding ${Math.round(row(s, true).padding * 100)}% and ${Math.round(row(s, false).padding * 100)}%.`; }});
  $("sizeTip").textContent = rest;
}

const last = m => m.loads.at(-1);
const sorted4 = row(job.batch, true).per_s, unsorted32 = row(32, false).per_s, single = row(1, false).per_s;
$("lead").textContent = `The same model scores about 20 reviews a second either way. What differs is the empty time: a live server is paid for all day, and a batch job only while it works. Move the sliders to match your own service.`;
$("waitTitle").textContent = "A live server needs spare room, and you pay for it";
$("waitText").textContent = `A live server slows down long before it is full. This one can manage ${Math.round(one.most_per_s)} a second flat out. At ${one.loads[0].rate} a second, 95% of answers came within ${secs(one.loads[0].p95)}. At ${last(one).rate} it was ${secs(last(one).p95)}, because requests arrive in bunches and queue.`;
$("waitText2").textContent = `Joining waiting requests into one model call is common advice. Here it cut the most the server could handle to ${joined.most_per_s.toFixed(0)} a second, because short reviews get padded to match long ones, and at 11 a second 95% of answers took up to ${secs(joined.loads.find(l => l.rate === 11).p95)}. Joining only similar lengths avoids that and brings it back to ${similar.most_per_s.toFixed(0)}, still no better than one at a time.`;
$("sizeTitle").textContent = "Bigger batches do not help on this machine, and unsorted ones hurt";
$("sizeText").textContent = `Sorted by length, ${job.batch} at a time was the fastest at ${sorted4} a second, only ${Math.round((sorted4 / single - 1) * 100)}% better than one at a time. In the order they came, 32 at a time fell to ${unsorted32}, less than half.`;
$("sizeText2").textContent = "A single review already keeps this ordinary processor busy. A graphics card has far more room to fill, so batching usually matters much more there. That was not measured here.";
$("facts").innerHTML = [
  `Model: DistilBERT, reading Amazon product reviews as positive or negative. It got ${(job.accuracy * 100).toFixed(1)}% of ${num(job.reviews)} right.`,
  `Both ways gave the same answer on all ${job.same_answer_as_live} reviews compared.`,
  `Machine: 2 Intel cores of a shared cloud machine, for both. Settings took turns so its ups and downs hit each equally.`,
  `Live: ${num(modes.reduce((n, m) => n + m[1].loads.reduce((a, l) => a + l.requests, 0), 0))} requests over HTTP on the same computer, so no internet delay is included.`,
  "Price: AWS c7i.large, 2 cores, in Virginia, looked up on 27 December 2026. It was not rented for this test, so its speed may differ.",
  "Assumed: smooth daily traffic with one peak, spare machines that start instantly, and a minute for each batch machine to start. Storage and staff time are left out."
].map(t => `<li>${t}</li>`).join("");
$("table").innerHTML = "<tr><th>Server</th><th>Requests a second</th><th>Half by, seconds</th><th>95% by</th><th>99% by</th><th>Average joined</th></tr>"
  + modes.flatMap(([n, m]) => m.loads.map((l, i) => `<tr><td>${i ? "" : n}</td><td>${l.rate}</td><td>${(l.p50 / 1000).toFixed(2)}</td><td>${(l.p95 / 1000).toFixed(2)}</td><td>${(l.p99 / 1000).toFixed(2)}</td><td>${l.mean_batch.toFixed(1)}</td></tr>`)).join("");

const draws = {cross: drawCost, wait: drawWait, size: drawSize};
const resized = new ResizeObserver(es => es.forEach(e => draws[e.target.id]()));
for (const id in draws) resized.observe($(id));
document.querySelector(".tool").addEventListener("input", drawCost);
document.querySelector(".tool").addEventListener("change", drawCost);
drawCost();
}

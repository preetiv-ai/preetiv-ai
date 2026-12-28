{
  const $ = id => document.getElementById(id);
  const LAKES = ["pukaki", "tekapo", "hawea"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const store = {};
  let lake = "pukaki", at = 0, mode = "all", timer = null;

  const time = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const nice = s => `${+s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
  const css = name => { const e = document.createElement("i"); e.style.color = `var(${name})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };

  async function load(name) {
    const d = await (await fetch(`data/${name}.json`)).json();
    const packed = Uint8Array.from(atob(d.cells), c => c.charCodeAt(0));
    const open = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));
    d.code = new Uint8Array(await new Response(open).arrayBuffer());
    d.t = d.days.map(time);
    d.img = new Image();
    d.img.src = `data/${name}.jpg`;
    await d.img.decode().catch(() => {});
    store[name] = d;
  }

  function drawMap() {
    const d = store[lake], c = $("map"), g = c.getContext("2d");
    if (c.width !== d.w || c.height !== d.h) { c.width = d.w; c.height = d.h; }
    g.drawImage(d.img, 0, 0, d.w, d.h);
    const wet = Math.round((d.level[at] - d.lo) / d.step) + 1;
    const layer = new ImageData(d.w, d.h), px = layer.data;
    for (let i = 0; i < d.code.length; i++) {
      const v = d.code[i], j = i * 4;
      if (v === 0) continue;
      if (v === 255) { px[j] = 38; px[j + 1] = 150; px[j + 2] = 168; px[j + 3] = 150; }
      else if (v <= wet) { px[j] = 96; px[j + 1] = 214; px[j + 2] = 224; px[j + 3] = 255; }   // floods and drains
      else { px[j] = 240; px[j + 1] = 171; px[j + 2] = 60; px[j + 3] = 255; }                  // dry just now
    }
    const o = document.createElement("canvas"); o.width = d.w; o.height = d.h;
    o.getContext("2d").putImageData(layer, 0, 0);
    g.drawImage(o, 0, 0);
    c.setAttribute("aria-label", `Map of ${d.name} on ${nice(d.days[at])}, level ${d.level[at].toFixed(1)} metres`);
  }

  function season(d) {                       // July to June, so that the winter low is not cut in half
    return d.days.map(s => (+s.slice(5, 7) >= 7 ? +s.slice(0, 4) : +s.slice(0, 4) - 1));
  }

  function drawChart() {
    const d = store[lake], W = $("chart").clientWidth, H = 330, L = 42, R = 12, T = 12, B = 26;
    const known = d.gauge ? d.gauge.level.filter(v => v !== null) : [];
    const lo = Math.floor(Math.min(...d.level, ...known) - 0.3), hi = Math.ceil(Math.max(...d.level, ...known) + 0.2);
    const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const start = Date.UTC(2018, 0, 1), end = Date.UTC(2027, 0, 1), YEAR = 365.25 * 864e5;
    const s = season(d), first = i => Date.UTC(s[i], 6, 1);
    const x = mode === "all" ? i => L + (d.t[i] - start) / (end - start) * (W - L - R)
      : i => L + (d.t[i] - first(i)) / YEAR * (W - L - R);
    const lines = [];
    for (let v = lo; v <= hi; v += hi - lo > 8 ? 2 : 1) lines.push(`<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`);
    if (mode === "all") for (let k = 2018; k < 2027; k++) lines.push(`<text x="${L + (Date.UTC(k, 6, 1) - start) / (end - start) * (W - L - R)}" y="${H - 6}" text-anchor="middle">${W < 480 ? "’" + String(k).slice(2) : k}</text>`);
    else [6, 8, 10, 0, 2, 4].forEach((m, k) => lines.push(`<text x="${L + (k / 6 + 0.02) * (W - L - R)}" y="${H - 6}">${MONTHS[m]}</text>`));
    const path = keep => {
      let out = "", prev = -1;
      d.t.forEach((t, i) => { if (!keep(i)) return; out += (prev >= 0 && s[prev] === s[i] || mode === "all" && prev >= 0 ? "L" : "M") + x(i).toFixed(1) + " " + y(d.level[i]).toFixed(1); prev = i; });
      return out;
    };
    let body = "";
    if (d.gauge && mode === "all") {
      const g0 = time(d.gauge.start);
      let p = "", pen = "M";
      d.gauge.level.forEach((v, i) => { if (v === null) { pen = "M"; return; } p += `${pen}${(L + (g0 + i * d.gauge.every * 864e5 - start) / (end - start) * (W - L - R)).toFixed(1)} ${y(v).toFixed(1)}`; pen = "L"; });
      body += `<path d="${p}" fill="none" stroke="var(--gold)" stroke-width="2"/>`;
      body += d.t.map((t, i) => t < start ? "" : `<circle cx="${x(i).toFixed(1)}" cy="${y(d.level[i]).toFixed(1)}" r="2.6" fill="var(--lake)"/>`).join("");
    } else if (mode === "all") body = `<path d="${path(i => d.t[i] >= start)}" fill="none" stroke="var(--lake)" stroke-width="2" stroke-linejoin="round"/>`;
    else body = `<path d="${path(i => s[i] !== s[at])}" fill="none" stroke="var(--soft)" stroke-opacity=".4" stroke-width="1.3"/><path d="${path(i => s[i] === s[at])}" fill="none" stroke="var(--lake)" stroke-width="3" stroke-linejoin="round"/>`;
    const cx = x(at), cy = y(d.level[at]);
    $("chart").innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Level of ${d.name} over time">${lines.join("")}${body}<line x1="${cx}" x2="${cx}" y1="${T}" y2="${H - B}" stroke="var(--ink)" stroke-opacity=".5"/><circle cx="${cx}" cy="${cy}" r="6" fill="var(--lake)" stroke="var(--bg)" stroke-width="2"/></svg>`;
    const svg = $("chart").firstChild;
    const pick = e => {
      const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      let best = at, far = 1e9;
      d.t.forEach((t, i) => { const q = Math.abs(x(i) - mx) + (mode === "all" ? 0 : Math.abs(y(d.level[i]) - my)); if (q < far) { far = q; best = i; } });
      if (best !== at) { stop(); at = best; show(); }
    };
    svg.addEventListener("pointermove", pick); svg.addEventListener("pointerdown", pick);
    $("charttitle").textContent = mode === "all" ? "Level, metres above sea level" : `July ${s[at]} to June ${s[at] + 1}, against the other years`;
    $("key").textContent = mode === "all" ? (d.gauge ? "Dots: from satellite. Gold line: the official gauge." : "Move across the chart to pick a day.") : "Metres above sea level. Grey lines are the other years. Move across the chart to pick a day.";
  }

  function show() {
    const d = store[lake];
    $("when").max = d.days.length - 1; $("when").value = at;
    $("when").setAttribute("aria-valuetext", nice(d.days[at]));
    $("day").textContent = `${d.name}, ${nice(d.days[at])}`;
    $("level").textContent = `${d.level[at].toFixed(1)} m`;
    const top = Math.max(...d.level), below = top - d.level[at];
    $("extra").textContent = `${Math.round(d.full[at])}% of the normal storage range, ${d.area[at].toFixed(0)} km² of water. ` + (below < 0.1 ? "The highest reading here." : `${below.toFixed(1)} m below the highest reading.`);
    $("mapnote").textContent = `Light blue: shore under water on this day. Orange: shore left dry. Photo behind: ${nice(d.photo_date)}.`;
    drawMap(); drawChart();
  }

  function stop() { clearInterval(timer); timer = null; $("play").textContent = "Play"; }
  $("play").addEventListener("click", () => {
    if (timer) return stop();
    if (at === store[lake].days.length - 1) at = 0;
    $("play").textContent = "Pause";
    timer = setInterval(() => { at++; show(); if (at >= store[lake].days.length - 1) stop(); }, 90);
  });
  $("when").addEventListener("input", e => { stop(); at = +e.target.value; show(); });
  $("modes").addEventListener("click", e => { if (e.target.dataset.m) { mode = e.target.dataset.m; press(); drawChart(); } });
  function press() {
    document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.l === lake));
    document.querySelectorAll("#modes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode));
  }
  function choose(name) {
    stop(); lake = name;
    const d = store[lake];
    at = d.level.indexOf(Math.min(...d.level));            // open on the lowest day, where the shore is most exposed
    press(); show();
  }

  Promise.all(LAKES.map(load)).then(async () => {
    const notes = await (await fetch("data/notes.json")).json();
    for (const n of notes.trust) {
      const p = document.createElement("p"), b = document.createElement("strong");
      b.textContent = n.figure; p.append(b, n.text); $("trust").append(p);
    }
    for (const n of notes.limits) { const li = document.createElement("li"); li.textContent = n; $("limits").append(li); }
    $("count").textContent = LAKES.reduce((n, l) => n + store[l].days.length, 0).toLocaleString("en-NZ");
    $("tabs").innerHTML = LAKES.map(l => `<button data-l="${l}">${store[l].name.replace("Lake ", "")}</button>`).join("");
    $("tabs").addEventListener("click", e => { if (e.target.dataset.l) choose(e.target.dataset.l); });
    choose("pukaki");
    const redraw = new ResizeObserver(() => drawChart());
    redraw.observe($("chart"));
  }).catch(e => { $("day").textContent = "The lake data did not load. If you opened this file directly, start a web server first (see the README)."; console.error(e); });
}

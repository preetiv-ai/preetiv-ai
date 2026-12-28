// Charts of the simulated experiments, with your own results laid over them.
window.Charts = (() => {
  const R = window.RESULTS, NS = "http://www.w3.org/2000/svg";
  const get = (task, view, waits, name) => R.summary.filter(g => g.task === task && g.view === view && g.waits === waits)
    .map(g => ({ x: g.delay, y: g[name][0], low: g[name][1], high: g[name][2] }));
  const el = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text !== undefined) e.textContent = text; return e; };
  const tip = document.getElementById("tip");
  const watch = new ResizeObserver(list => list.forEach(e => e.target.redraw && e.target.redraw()));
  let mine = [];

  function lines(svg, o) {
    const draw = () => {
      const w = svg.clientWidth, h = svg.clientHeight, m = { l: 40, r: o.right || 14, t: 14, b: 30 };
      if (!w) return;
      svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const xMax = o.xMax || 1000, X = x => m.l + x / xMax * (w - m.l - m.r), Y = y => h - m.b - Math.min(1, y / o.max) * (h - m.t - m.b);
      for (const v of o.ticks) {
        svg.append(el("line", { x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v), class: "grid" }), el("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end" }, o.tick(v)));
      }
      const xs = w < 200 ? [0, 1] : w < 330 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
      for (const f of xs) svg.append(el("text", { x: X(f * xMax), y: h - 9, "text-anchor": f === 1 ? "end" : f ? "middle" : "start" }, o.xTick(f * xMax) + (f === 1 ? " " + o.xUnit : "")));
      if (o.band) svg.append(el("rect", { x: m.l, width: w - m.l - m.r, y: Y(o.band[1]), height: Y(o.band[0]) - Y(o.band[1]), class: "goal" }));
      if (o.limit) svg.append(el("line", { x1: m.l, x2: w - m.r, y1: Y(o.limit), y2: Y(o.limit), class: "stop" }));
      for (const s of o.series) {
        if (s.data[0].low !== undefined) svg.append(el("path", { class: "area " + s.c, d: "M" + s.data.map(d => `${X(d.x)},${Y(d.high)}`).join("L") + "L" + s.data.slice().reverse().map(d => `${X(d.x)},${Y(d.low)}`).join("L") + "Z" }));
        svg.append(el("path", { class: "line " + s.c, d: "M" + s.data.map(d => `${X(d.x).toFixed(1)},${Y(d.y).toFixed(1)}`).join("L") }));
        if (s.label) svg.append(el("text", { x: X(s.at[0]), y: Y(s.at[1]), class: "name", "text-anchor": s.anchor || "start" }, s.label));
      }
      for (const p of o.dots ? o.dots() : []) svg.append(el("circle", { cx: X(p.x), cy: Y(p.y), r: 6, class: "mine " + (p.helped ? "hollow" : "") }));
      const cross = el("line", { y1: m.t, y2: h - m.b, class: "cross", visibility: "hidden" }); svg.append(cross);
      const points = o.series[0].data.map(d => d.x);
      const show = px => {
        const x = points.reduce((a, b) => Math.abs(X(b) - px) < Math.abs(X(a) - px) ? b : a);
        cross.setAttribute("x1", X(x)); cross.setAttribute("x2", X(x)); cross.setAttribute("visibility", "visible");
        const rows = o.series.map(s => { const d = s.data.find(q => q.x === x); return d && `${s.key}: ${o.say(d.y)}` + (d.low === undefined ? "" : ` (${o.say(d.low)} to ${o.say(d.high)})`); }).filter(Boolean);
        for (const p of o.dots ? o.dots() : []) if (p.x === x) rows.push(`You, ${p.helped ? "with the ghost" : "camera only"}: ${o.say(p.y)} (${p.n} ${p.n === 1 ? "try" : "tries"})`);
        tip.replaceChildren(...[`${o.xTick(x)} ${o.xUnit}`, ...rows].map(t => { const d = document.createElement("div"); d.textContent = t; return d; }));
        tip.hidden = false;
        const b = svg.getBoundingClientRect();
        tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, b.left + X(x) + 12)) + "px";
        tip.style.top = Math.max(8, b.top - tip.offsetHeight + 40) + "px";
      };
      svg.onpointermove = svg.onpointerdown = e => show(e.clientX - svg.getBoundingClientRect().left);
      svg.onpointerleave = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); };
    };
    svg.redraw = draw; watch.observe(svg); draw();
  }

  const percent = v => Math.round(v * 100) + "%", secs = v => v.toFixed(1) + " s", ms = v => String(Math.round(v));

  function all() {
    lines(document.getElementById("reach-chart"), {
      max: 20, ticks: [0, 5, 10, 15, 20], tick: v => v + " s", xTick: ms, xUnit: "ms", say: secs,
      series: [
        { key: "Keeps correcting", c: "keeps", data: get("reach", "camera", false, "time"), label: "Keeps correcting", at: [590, 12], anchor: "end" },
        { key: "Waits for the picture", c: "waits", data: get("reach", "camera", true, "time"), label: "Waits for the picture", at: [990, 4.3], anchor: "end" },
        { key: "Ghost arm", c: "ghosted", data: get("reach", "ghost", true, "time"), label: "Ghost arm", at: [990, 0.9], anchor: "end" }],
      dots: () => mine,
    });
    for (const v of ["camera", "bar", "felt", "limit"]) lines(document.getElementById("press-" + v), {
      max: 1, ticks: [0, 0.5, 1], tick: percent, xTick: ms, xUnit: "ms", say: percent,
      series: [{ key: "Keeps correcting", c: "keeps", data: get("press", v, false, "too_hard") }, { key: "Waits", c: "waits", data: get("press", v, true, "too_hard") }],
    });
    for (const d of [0, 300]) {
      const t = R.traces["felt@" + d];
      lines(document.getElementById("trace-" + d), {
        max: 24, ticks: [0, 8, 16, 24], tick: v => v + " N", xMax: 30, xTick: v => String(+v.toFixed(2)), xUnit: "s", say: v => v.toFixed(1) + " N", band: [4, 8], limit: 15,
        series: [{ key: "Push", c: "waits", data: t.map((y, i) => ({ x: i * R.trace_step, y })).filter(p => p.x <= 30) }],
      });
    }
    document.getElementById("rows").innerHTML = R.summary.map(g => `<tr>${[
      g.task === "reach" ? "Reach" : "Press", { camera: "Camera only", ghost: "Ghost arm", bar: "Force bar", felt: "Force on the hand", limit: "Push limit", "bar+limit": "Bar and push limit" }[g.view],
      g.waits ? "Waits" : "Keeps correcting", g.delay + " ms", secs(g.time[0]), percent(g.ok[0]), g.too_hard ? percent(g.too_hard[0]) : ""].map(c => `<td>${c}</td>`).join("")}</tr>`).join("");
  }

  function yours(log) {
    const groups = new Map();
    for (const r of log) {
      const k = [r.task, r.delay, r.jitter, r.view, r.limit].join();
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    const list = [...groups.values()].sort((a, b) => a[0].task.localeCompare(b[0].task) * -1 || a[0].delay - b[0].delay);
    mine = list.filter(g => g[0].task === "reach" && !g[0].jitter).map(g => ({ x: g[0].delay, y: mean(g.map(r => r.time)), n: g.length, helped: g[0].view === "ghost" }));
    const body = document.getElementById("mine");
    body.replaceChildren(...list.map(g => {
      const r = g[0], tr = document.createElement("tr");
      const seen = { camera: "Camera only", ghost: "Ghost arm", bar: "Force bar" }[r.view] + (r.limit ? ", push limit" : "");
      for (const c of [r.task === "reach" ? "Reach" : "Press", r.delay + (r.jitter ? ` to ${r.delay + r.jitter}` : "") + " ms", seen, g.length, secs(mean(g.map(q => q.time))),
        r.task === "press" ? `${g.filter(q => q.tooHard).length} of ${g.length}` : "–"]) {
        const td = document.createElement("td"); td.textContent = c; tr.append(td);
      }
      return tr;
    }));
    document.getElementById("mine-table").hidden = !list.length;
    document.getElementById("mine-none").hidden = !!list.length;
    document.getElementById("reach-chart").redraw?.();
  }
  return { all, yours };
})();

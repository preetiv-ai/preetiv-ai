{
  const $ = id => document.getElementById(id);
  const T = window.DATA.table, R = window.DATA.results, C = Canary, WAIT = R.label_wait;
  const MEASURES = ["Errors", "Slow answers", "Mistakes"], LANES = [0, 0.01, 0.05, 0.25, 0.5, 1];
  const NOTES = {
    full_day: "Compares failures on both versions. Stays at 5% until a full day of results is in.",
    evidence: "Compares failures on both versions, at the same moment. Waits at 5% for the first results.",
    repeated: "A two-sample test on the totals so far. Rolls back the first time it looks significant.",
    limits: "Watches the new version alone. Ten bad minutes in total and it is rolled back. It cannot see mistakes.",
  };
  const settings = rule => rule === "full_day" ? { rule: "evidence", cover: 1440, horizon: 2880 } : { rule };
  const count = n => Math.round(n).toLocaleString("en-NZ");
  const rate = (a, n) => n ? (100 * a / n).toFixed(2) + "%" : "–";
  const pct = x => x > 0 && x < 0.01 ? (100 * x).toFixed(1) + "%" : (x < 1 && x > 0.99 ? (100 * x).toFixed(1) : Math.round(100 * x)) + "%";
  const span = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let run, seed = 7, timer = 0, hover = -1;

  function fresh() {
    const key = $("scenario").value, rule = $("rule").value;
    const ctl = new C.Controller(settings(rule));
    run = { key, rule, ctl, service: new C.Service(T, C.SCENARIOS[key], +$("traffic").value, seed, WAIT),
      points: [], log: [[0, "Rollout started at 1% of traffic"]], sum: MEASURES.map(() => [0, 0, 0, 0]), waited: "" };
    const at = new Date(Date.UTC(2013, 6, 1 + run.service.day, 0, run.service.start));
    run.from = at.toLocaleString("en-NZ", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "UTC" });
    $("ruleNote").textContent = NOTES[rule];
  }

  function minute() {
    const { ctl, service, sum, log, points } = run, before = ctl.share, m = ctl.minute;
    const sc = C.SCENARIOS[run.key];
    if (sc.after === m && m) log.push([m, "The new version starts to break"]);
    if (sc.outage && m === service.outageAt) log.push([m, "Outage: both versions fail 5% of requests"]);
    if (sc.outage && m === service.outageAt + 20) log.push([m, "Outage over"]);
    if (m === WAIT) log.push([m, "First results are in for the predictions"]);
    const x = service.minute(m, before);
    const put = (i, a, b, c, d) => [a, b, c, d].forEach((v, k) => { sum[i][k] += v; });
    put(0, x.sErrors, x.sRequests, x.nErrors, x.nRequests);
    put(1, x.sSlow, x.sRequests, x.nSlow, x.nRequests);
    put(2, x.sCost[0] + 2 * x.sCost[1], x.sLabels, x.nCost[0] + 2 * x.nCost[1], x.nLabels);
    ctl.step(x);
    points.push([before, ...ctl.near.map(n => Math.max(0, Math.min(1, n))), sum[0][3]]);
    if (ctl.status === C.ROLLED_BACK) log.push([ctl.minute, `Rolled back because of ${MEASURES[ctl.why].toLowerCase()}, after ${count(sum[0][3])} requests on the new version`]);
    else if (ctl.share !== before) {
      log.push([ctl.minute, ctl.share === 1 ? "New version takes all traffic. Late results are still watched" : `Raised to ${pct(ctl.share)}`]);
      run.waited = "";
      if (sc.above && before < sc.above && ctl.share >= sc.above) log.push([ctl.minute, "The new version cannot keep up with this much traffic"]);
    } else if (ctl.status === C.RUNNING && ctl.since >= ctl.c.bake && ctl.waiting && ctl.waiting !== run.waited && ctl.waiting !== "a clean minute") {
      run.waited = ctl.waiting;
      log.push([ctl.minute, `Staying at ${pct(before)}, waiting for ${ctl.waiting}`]);
    }
    if (ctl.status === C.DONE) log.push([ctl.minute, "Late results checked. Rollout finished"]);
    if (ctl.status === C.HELD) log.push([ctl.minute, "Out of time. Left for a person to decide"]);
  }

  // ---- drawing ----
  const horizon = () => Math.max(240, Math.ceil((run.ctl.minute * 1.08 + 5) / 60) * 60);
  const W = svg => Math.max(200, svg.clientWidth);

  function ticks(max, width) {
    const step = [30, 60, 120, 240, 360, 480, 720].find(s => max / s <= Math.max(3, width / 90)) || 1440;
    return Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  }
  const hour = t => t % 60 ? `${t} min` : `${t / 60} h`;

  function bird(x, y, state) {
    const [body, wing] = state === "bad" ? ["#c3271b", "#8f1108"] : ["#fff", "#e9dfb4"];
    const lift = state === "bad" ? "M-4 -13 C-22 -36 -30 -30 -31 -18 C-24 -12 -14 -8 -2 -8 Z" : "M2 -18 C-9 -20 -19 -14 -25 -5 C-15 -3 -4 -4 4 -9 Z";
    return `<g transform="translate(${x} ${y})" stroke="#1d1b16" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M-4 0V-5M4 0V-5" fill="none"/><path d="M-17 -10 L-38 1 L-34 -9 Z" fill="${wing}"/>
      <path d="M-20 -9 C-16 -22 -6 -26 2 -28 C4 -38 20 -40 23 -29 C25 -17 15 -4 2 -4 C-8 -4 -15 -5 -20 -9 Z" fill="${body}"/>
      <path d="${lift}" fill="${wing}"/><path d="M23 -31 L32 -27 L22 -24 Z" fill="#f08a24"/>${state === "bad" ? '<path d="M13 -33l5 5m0 -5l-5 5" fill="none"/>' : '<circle cx="15" cy="-30" r="1.6" fill="#1d1b16"/>'}</g>`;
  }

  function ride() {
    const svg = $("ride"), w = W(svg), h = svg.clientHeight, L = 44, r = 40, top = 48, base = h - 26, max = horizon();
    const X = t => L + t / max * (w - L - r), Y = s => base - LANES.indexOf(s) / (LANES.length - 1) * (base - top);
    let out = LANES.map(s => `<line x1="${L}" x2="${w - 4}" y1="${Y(s)}" y2="${Y(s)}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(s) + 4}" text-anchor="end">${pct(s)}</text>`).join("");
    out += ticks(max, w).filter(t => X(t) < w - 20).map(t => `<text x="${X(t)}" y="${h - 4}" text-anchor="${t ? "middle" : "start"}">${hour(t)}</text>`).join("");
    const P = run.points;
    let d = `M${X(0)} ${Y(0.01)}`;
    P.forEach((p, i) => { if (i && p[0] !== P[i - 1][0]) d += `H${X(i)}V${Y(p[0])}`; });
    const now = run.ctl.share, x = X(run.ctl.minute);
    d += `H${x}V${Y(now)}`;
    out += `<path d="${d}V${base}H${X(0)}Z" fill="var(--coal)" opacity=".1"/><path d="${d}" fill="none" stroke="var(--coal)" stroke-width="3" stroke-linejoin="round"/>`;
    if (hover >= 0 && hover < P.length) out += `<line x1="${X(hover)}" x2="${X(hover)}" y1="${top - 10}" y2="${base}" stroke="var(--soft)"/><circle cx="${X(hover)}" cy="${Y(P[hover][0])}" r="5" fill="var(--coal)" stroke="var(--bg)" stroke-width="2"/>`;
    out += bird(Math.max(x, L + 38), Y(now) - 1, run.ctl.status === C.ROLLED_BACK ? "bad" : "ok");
    svg.innerHTML = out;
    svg.onpointermove = e => { hover = Math.round((e.clientX - svg.getBoundingClientRect().left - L) / (w - L - r) * max); if (hover < 0 || hover >= P.length) hover = -1; draw(); };
    svg.onpointerleave = () => { hover = -1; draw(); };
  }

  function dials() {
    const max = horizon();
    MEASURES.forEach((name, i) => {
      const svg = $("d" + i), w = W(svg), h = svg.clientHeight, X = t => t / max * (w - 6), Y = v => h - 2 - v * (h - 22);
      const d = run.points.map((p, t) => `${t ? "L" : "M"}${X(t + 1).toFixed(1)} ${Y(p[i + 1]).toFixed(1)}`).join("");
      const hit = run.ctl.status === C.ROLLED_BACK && run.ctl.why === i, blind = run.rule === "limits" && i === 2;
      svg.innerHTML = `<line x1="0" x2="${w}" y1="${Y(1)}" y2="${Y(1)}" stroke="var(--stop)" stroke-width="1.5"/><text x="0" y="${Y(1) - 6}">Rolls back here</text>
        <line x1="0" x2="${w}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/>` + (blind ? `<text x="0" y="${Y(0.4)}">Not watched by this rule</text>` : `<path d="${d}" fill="none" stroke="${hit ? "var(--stop)" : "var(--coal)"}" stroke-width="2.5" stroke-linejoin="round"/>`)
        + (hover >= 0 ? `<line x1="${X(hover + 1)}" x2="${X(hover + 1)}" y1="${Y(1)}" y2="${Y(0)}" stroke="var(--soft)"/>` : "");
      const [a, n, b, k] = run.sum[i];
      const show = (x, y) => i === 2 ? (y ? (100 * x / y).toFixed(1) : "–") : rate(x, y);
      $("n" + i).innerHTML = i === 2 && !n ? "No results back yet" : `New <b>${show(b, k)}</b>, current <b>${show(a, n)}</b>${i === 2 ? " points per 100" : ""}`;
    });
  }

  function sentence() {
    const { ctl, sum } = run, at = span(ctl.minute), n = count(sum[0][3]);
    if (ctl.status === C.ROLLED_BACK) return `Rolled back after ${span(ctl.ended)} because of ${MEASURES[ctl.why].toLowerCase()}. The new version answered ${n} requests.`;
    if (ctl.status === C.DONE) return `The new version has taken over. It reached everyone after ${span(ctl.fullAt)}.`;
    if (ctl.status === C.HELD) return `Held at ${pct(ctl.share)}. There was not enough evidence either way, so a person decides.`;
    if (ctl.status === C.WATCHING) return `${at}: everyone is on the new version, while late results are checked.`;
    return `${at}: ${pct(ctl.share)} of traffic is on the new version${ctl.since >= ctl.c.bake && ctl.waiting ? `, waiting for ${ctl.waiting}` : ""}.`;
  }

  function draw() {
    ride(); dials();
    const s = sentence(), bad = run.ctl.status === C.ROLLED_BACK;
    if ($("say").textContent !== s) $("say").textContent = s;
    $("say").className = bad ? "bad" : "";
    const p = run.points[hover];
    $("tip").textContent = p ? `${span(hover)}: ${pct(p[0])} of traffic on the new version, ${count(p[4])} requests so far` : `Started ${run.from}`;
    $("log").innerHTML = run.log.map(([t, text]) => `<li><b>${span(t)}</b> ${text}</li>`).join("");
    $("go").textContent = timer ? "Pause" : "Play";
    $("go").disabled = $("end").disabled = !run.ctl.active;
  }

  // ---- controls ----
  const stop = () => { clearInterval(timer); timer = 0; };
  function play() {
    stop();
    if (!run.ctl.active) return;
    timer = setInterval(() => {
      const pace = run.ctl.c.cover && run.ctl.minute > 240 ? 12 : 3;
      for (let i = 0; i < pace && run.ctl.active; i++) minute();
      if (!run.ctl.active) stop();
      draw();
    }, 50);
    draw();
  }
  function skip() { stop(); while (run.ctl.active) minute(); draw(); }
  function begin() { stop(); hover = -1; fresh(); $("tally").textContent = ""; calm.matches ? skip() : play(); }

  let batch = 0;
  function many() {
    const id = ++batch, key = $("scenario").value, rule = $("rule").value, traffic = +$("traffic").value, tally = { 2: 0, 3: 0, 4: 0 };
    let i = 0;
    const chunk = () => {
      if (id !== batch) return;
      const until = performance.now() + 30;
      while (i < 200 && performance.now() < until) {
        const ctl = new C.Controller(settings(rule)), service = new C.Service(T, C.SCENARIOS[key], traffic, 1000 + 7919 * i++, WAIT);
        while (ctl.active) ctl.step(service.minute(ctl.minute, ctl.share));
        tally[ctl.status]++;
      }
      $("tally").textContent = `${i} of 200: ${tally[2]} reached everyone, ${tally[4]} rolled back, ${tally[3]} left for a person.`;
      if (i < 200) setTimeout(chunk, 0);
    };
    chunk();
  }

  $("scenario").innerHTML = [["Good versions", true], ["Bad versions", undefined]].map(([label, good]) =>
    `<optgroup label="${label}">${Object.entries(C.SCENARIOS).filter(([, s]) => s.good === good).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join("")}</optgroup>`).join("");
  $("scenario").value = "load";
  $("rule").value = "evidence";
  $("dials").innerHTML = MEASURES.map((m, i) => `<div><h3>${m}</h3><svg id="d${i}" role="img" aria-label="${m}: how close the rule is to rolling back"></svg><p id="n${i}"></p></div>`).join("");
  ["scenario", "rule", "traffic"].forEach(id => { $(id).onchange = () => { batch++; begin(); save(); }; });
  $("go").onclick = () => { if (timer) { stop(); draw(); } else play(); };
  $("end").onclick = skip;
  $("again").onclick = () => { seed = seed * 31 + 17 & 0x7fffffff; batch++; begin(); };
  $("many").onclick = many;
  const save = () => window.claude?.hot?.snapshot(() => ({ s: $("scenario").value, r: $("rule").value, t: $("traffic").value }));

  // ---- results ----
  const S = R.scenarios, RULES = [["limits", "Fixed limits"], ["repeated", "Ordinary test"], ["evidence", "Evidence"], ["full_day", "Evidence, full day"]];
  const right = (k, r) => C.SCENARIOS[k].good ? S[k][r].through : k === "worse" ? 1 - S[k][r].clearly_worse_through : S[k][r].rolled_back;
  const group = good => Object.keys(C.SCENARIOS).filter(k => C.SCENARIOS[k].good === good).map(k =>
    `<tr><td>${C.SCENARIOS[k].name}${k === "worse" ? "*" : ""}</td>${RULES.map(([r]) => { const v = right(k, r); return `<td${v < 0.9 ? ' class="no"' : ""}>${pct(v)}</td>`; }).join("")}</tr>`).join("");
  $("right").innerHTML = `<thead><tr><th></th>${RULES.map(r => `<th>${r[1]}</th>`).join("")}</tr></thead><tbody><tr class="gap"><td colspan="5">Good versions that reached everyone</td></tr>${group(true)}<tr class="gap"><td colspan="5">Bad versions rolled back</td></tr>${group(undefined)}</tbody>`;
  const W4 = S.worse, all = (k, r) => pct(1 - W4[r].clearly_worse_stopped_before_full);
  $("rightNote").textContent = `* Counts the ${count(W4.evidence.clearly_worse_runs)} of 2,000 rollouts where the model was more than 20% worse over the next day. By then it had already reached everyone in ${all(0, "repeated")} of them with the ordinary test, ${all(0, "evidence")} with evidence and ${all(0, "full_day")} with a full day of results. The full day has a cost: a good version takes about ${Math.round(S.same.full_day.minutes_to_full / 60)} hours to reach everyone instead of ${Math.round(S.same.evidence.minutes_to_full / 60)}.`;
  const bars = (id, rows, hot) => { const top = Math.max(...rows.map(r => r[1]), 1e-9); $(id).innerHTML = rows.map(([n, v, t]) => `<div class="bar${hot ? " hot" : ""}"><span>${n}</span><div><i style="width:${(70 * v / top).toFixed(1)}%"></i><b>${t}</b></div></div>`).join(""); };
  bars("reach", RULES.map(([r, n]) => [n, W4[r].requests_on_bad_version, count(W4[r].requests_on_bad_version)]));
  const by = (k, f) => Object.entries(R.by_traffic).map(([t, v]) => [`${count(+t)} a minute`, v[k].limits[f], pct(v[k].limits[f])]);
  bars("stopped", by("same", "rolled_back"), true);
  bars("missed", by("leak", "through"), true);
  $("flights").textContent = count(R.flights.flights);
  $("live").textContent = "The Python version also ran in front of two real model servers. It let the healthy model through, and rolled back one that crashed and one that stalled on 3% of requests within a second.";

  const redraw = new ResizeObserver(() => run && draw());
  const start = d => { if (d?.s) { $("scenario").value = d.s; $("rule").value = d.r; $("traffic").value = d.t; } begin(); redraw.observe($("ride")); };
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start();
}

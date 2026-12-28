{
  const $ = id => document.getElementById(id);
  const D = window.DATA, R = D.results, EXPECTED = 5000;
  const flights = Uint8Array.from(atob(D.flights), c => c.charCodeAt(0));
  const short = ["", "Straight-line model, schedule only", "Boosted trees, schedule only", "Trees plus weather and recent delays", "Version 3 plus departure delay"];
  const num = (x, d = 1) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(d);
  const signed = x => (x > 0 ? "+" : "") + num(x);
  const count = n => n.toLocaleString("en-NZ");
  const pct = x => (x * 100 < 10 ? (x * 100).toFixed(1).replace(/\.0$/, "") : Math.round(x * 100)) + "%";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const day = i => D.dayEnds.findIndex(e => i < e);
  const date = i => i >= flights.length ? "31 December" : new Date(Date.UTC(2013, 6, 1 + day(i))).toLocaleDateString("en-NZ", { day: "numeric", month: "long", timeZone: "UTC" });

  // Everything that happened, as [flight number, action, value]. Replaying it rebuilds the page's state.
  let actions, i, champion, past, test, log, timer = 0;

  function clear() { actions = []; i = 0; champion = 1; past = [1]; test = null; log = [["1 July", "Version 1 promoted as the first champion"]]; }

  function act(kind, value) {
    actions.push([i, kind, value]);
    const now = date(i);
    if (kind === "start") {
      test = { ...value, champion, salt: "test-" + actions.length, state: AB.newState(), points: [], from: i, status: "running" };
      log.push([now, `Test started: version ${value.challenger} gets ${value.share}% of traffic against version ${champion}`]);
    } else if (kind === "share") {
      test.share = value;
      log.push([now, `Share changed to ${value}%`]);
    } else if (kind === "promote") {
      champion = value; past.push(value); test = null;
      log.push([now, `Version ${value} promoted`]);
    } else if (kind === "back") {
      past.pop(); champion = past[past.length - 1]; test = null;
      log.push([now, `Rolled back to version ${champion}`]);
    }
  }

  /** Send flights through the split until flight `to`, or until the test is decided. */
  function run(to) {
    const s = test.state;
    for (; i < to && test.status === "running"; i++) {
      const f = flights[i], share = test.share / 100, arm = AB.arm(test.salt, i, share);
      if (AB.outcome(f) === 2) continue;
      AB.update(s, arm, share, AB.cost(f, arm === "challenger" ? test.challenger : test.champion));
      if (s.n >= 100 && s.n % (s.n < 5000 ? 50 : 500) === 0) point();
      const v = AB.verdict(s, EXPECTED, test.wait);
      if (v.startsWith("challenger")) finish(v);
    }
    if (i >= flights.length && test.status === "running") finish("no clear difference");
  }
  function point() { const c = AB.interval(test.state, EXPECTED, 1); if (c) test.points.push([test.state.n, c[0] * 100, c[1] * 100, c[2] * 100, i]); }
  function finish(v) {
    test.status = v; point();
    log.push([date(i), { "challenger better": `Version ${test.challenger} won`, "challenger worse": `Version ${test.challenger} lost, all traffic back to version ${test.champion}` }[v] || "Ended with no clear difference"]);
  }

  // ---- drawing ----
  function sentence() {
    if (!test) return i >= flights.length ? "The flights have run out. Start over to test again." : `Version ${champion} answers all traffic. Pick a version to test against it.`;
    const c = `Version ${test.challenger}`, n = count(test.state.n);
    if (test.status === "challenger better") return `${c} is better. Decided on ${date(i)} after ${n} results.`;
    if (test.status === "challenger worse") return `${c} is worse and has been taken off traffic. Decided on ${date(i)} after ${n} results.`;
    if (test.status !== "running") return `No clear difference after ${n} results. Keep version ${test.champion}.`;
    if (test.state.n < test.wait) return `${date(i)}: too early to decide. ${n} of ${count(test.wait)} results are in.`;
    return `${date(i)}: no clear difference yet after ${n} results.`;
  }

  function draw() {
    const running = test && test.status === "running";
    document.querySelectorAll("#versions label").forEach(l => {
      const v = +l.dataset.v, input = l.querySelector("input");
      input.disabled = v === champion || running;
      l.querySelector("i").hidden = v !== champion;
      if (test && v === test.challenger) input.checked = true;
      else if (input.checked && v === champion) document.querySelector(`#versions input[value="${champion < 4 ? champion + 1 : 3}"]`).checked = true;
    });
    $("wait").disabled = running;
    $("shareOut").textContent = $("share").value + "%";
    $("go").textContent = timer ? "Pause" : running ? "Continue" : "Start test";
    $("go").disabled = i >= flights.length;
    $("end").disabled = i >= flights.length;
    const pick = test ? test.challenger : null;
    $("promote").textContent = pick ? `Promote version ${pick}` : "Promote";
    $("promote").disabled = !pick;
    $("promote").className = test && test.status === "challenger better" ? "main" : "";
    $("back").disabled = past.length < 2;
    $("say").textContent = sentence();
    const s = test && test.state, avg = a => (a && a.n ? num((100 * a.sum) / a.n) : "–");
    const c = s && AB.interval(s, EXPECTED);
    $("ca").textContent = avg(s && s.champion);
    $("cb").textContent = avg(s && s.challenger);
    $("cd").textContent = c ? signed(c[0] * 100) : "–";
    const lab = (id, colour, text) => { $(id).replaceChildren(); if (colour) { const k = document.createElement("i"); k.className = "key"; k.style.background = colour; $(id).append(k); } $(id).append(text); };
    lab("la", "var(--ink)", `version ${test ? test.champion : champion}, points per 100 flights`);
    lab("lb", "var(--new)", test ? `version ${test.challenger}, points per 100 flights` : "new version, points per 100 flights");
    lab("ld", "", c ? `difference, likely ${signed(c[1] * 100)} to ${signed(c[2] * 100)}` : "difference, shown from 500 results");
    $("log").replaceChildren(...log.slice().reverse().map(([when, what]) => { const li = document.createElement("li"); li.textContent = `${when}: ${what}`; return li; }));
    chart();
  }

  let scale = null;
  function chart(hover) {
    const svg = $("chart"), w = svg.clientWidth, h = svg.clientHeight, L = 40, B = 40, T = 22, RIGHT = 12;
    const pts = test ? test.points : [];
    const last = pts.length ? pts[pts.length - 1][0] : 0;
    const xMax = Math.max(1000, last, test && test.status === "running" ? Math.min(test.wait * 1.1, last * 2 + 1000) : 0);
    const reach = pts.filter(p => p[0] >= Math.min(500, last)).reduce((m, p) => Math.max(m, Math.abs(p[2]), Math.abs(p[3])), 5);
    const step = [2, 5, 10, 20, 50, 100].find(s => reach / s <= 3) || 100, yMax = Math.ceil(reach / step) * step;
    const x = n => L + (n / xMax) * (w - L - RIGHT), y = d => T + ((yMax - Math.max(-yMax, Math.min(yMax, d))) / (2 * yMax)) * (h - T - B);
    let o = "";
    for (let d = -yMax; d <= yMax; d += step) o += `<line x1="${L}" x2="${w - RIGHT}" y1="${y(d)}" y2="${y(d)}" stroke="var(${d ? "--line" : "--ink"})"/><text x="${L - 8}" y="${y(d) + 4}" text-anchor="end">${signed(d).replace(".0", "")}</text>`;
    const xs = [500, 1000, 2000, 5000, 10000, 20000, 50000].find(s => xMax / s <= (w < 480 ? 4 : 6)) || 50000;
    for (let n = 0; n <= xMax; n += xs) o += `<text x="${x(n)}" y="${h - B + 20}" text-anchor="${n ? "middle" : "start"}">${count(n)}</text>`;
    o += `<text x="${w - RIGHT}" y="${h - 3}" text-anchor="end">results so far</text>`;
    if (pts.length) {
      const up = pts.map(p => `${x(p[0])},${y(p[3])}`), dn = pts.map(p => `${x(p[0])},${y(p[2])}`).reverse();
      o += `<polygon points="${up.concat(dn).join(" ")}" fill="var(--new)" opacity=".18"/><polyline points="${pts.map(p => `${x(p[0])},${y(p[1])}`).join(" ")}" fill="none" stroke="var(--new)" stroke-width="2" stroke-linejoin="round"/>`;
      if (test.wait > 500 && test.wait < xMax) o += `<line x1="${x(test.wait)}" x2="${x(test.wait)}" y1="${T}" y2="${h - B}" stroke="var(--soft)" stroke-dasharray="3 4"/>`;
      const p = hover || pts[pts.length - 1];
      if (hover) o += `<line x1="${x(p[0])}" x2="${x(p[0])}" y1="${T}" y2="${h - B}" stroke="var(--ink)"/>`;
      o += `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="5" fill="var(--new)" stroke="var(--bg)" stroke-width="2"/>`;
      $("tip").textContent = hover ? `${date(p[4])}, ${count(p[0])} results: ${signed(p[1])}, likely ${signed(p[2])} to ${signed(p[3])}` : "The shaded band is the likely range. The test is decided once the band clears zero" + (test.wait > 500 ? ", from the dashed line on." : ".");
    } else $("tip").textContent = "Start a test to see the difference build up.";
    o += `<text x="${L + 4}" y="${T - 8}">new model worse</text><text x="${L + 4}" y="${h - B - 6}">new model better</text>`;
    svg.innerHTML = o;
    scale = { x, pts };
  }
  $("chart").addEventListener("pointermove", e => {
    if (!scale || !scale.pts.length || timer) return;
    const at = e.clientX - $("chart").getBoundingClientRect().left;
    chart(scale.pts.reduce((a, b) => (Math.abs(scale.x(b[0]) - at) < Math.abs(scale.x(a[0]) - at) ? b : a)));
  });
  $("chart").addEventListener("pointerleave", () => { if (!timer) chart(); });

  // ---- controls ----
  const stop = () => { clearInterval(timer); timer = 0; };
  const begin = () => { if (!test || test.status !== "running") act("start", { challenger: +document.querySelector("#versions input:checked").value, share: +$("share").value, wait: +$("wait").value }); };
  const tick = () => {
    if (!test || test.status !== "running") { stop(); return draw(); }
    run(test.state.n < 1500 ? i + 60 : D.dayEnds[day(i)]);
    if (test.status !== "running") stop();
    draw();
  };
  $("go").onclick = () => { if (timer) stop(); else { begin(); timer = setInterval(tick, calm.matches ? 400 : 90); } draw(); };
  $("end").onclick = () => { stop(); begin(); run(flights.length); draw(); };
  $("promote").onclick = () => { stop(); act("promote", test.challenger); draw(); };
  $("back").onclick = () => { stop(); act("back"); draw(); };
  $("reset").onclick = () => { stop(); clear(); draw(); };
  $("share").oninput = () => { $("shareOut").textContent = $("share").value + "%"; };
  $("share").onchange = () => { if (test && test.status === "running") { act("share", +$("share").value); draw(); } };

  // ---- fixed results ----
  $("versions").insertAdjacentHTML("beforeend", D.versions.map(v => `<label class="v" data-v="${v.version}"><input type="radio" name="v" id="v${v.version}" value="${v.version}" ${v.version === 2 ? "checked" : ""}><span><b>Version ${v.version}</b><small>${short[v.version]}</small></span><span style="text-align:right"><b>${num(v.june_cost_per_100)}</b><i hidden>Champion</i></span></label>`).join(""));
  const bars = (rows, max, text) => rows.map(([name, value, hot]) => `<div class="bar${hot ? " hot" : ""}"><span>${name}</span><div><i style="width:${(value / max) * 72}%"></i><b>${text(value)}</b></div></div>`).join("");
  const rank = (title, scores) => `<div><h3>${title}</h3><div>${bars([1, 2, 3, 4].map(v => [`Version ${v}`, scores[v], v === 4]), 60, x => num(x))}</div></div>`;
  $("rank").innerHTML = rank("June records, points per 100 flights", R.june_cost_per_100) + rank("Live from July to December, points per 100 flights", R.live_cost_per_100);
  const both = x => x.better + x.worse, aa = R.tests["same model, v1 against v1"];
  $("peek").innerHTML = bars([["Ordinary, checked early", both(aa.peek)], ["Ordinary, one look", both(aa.once)], ["This page's test", both(aa.ours), true]], .4, pct);
  const r = R.ramp_same_model;
  $("ramp").innerHTML = bars([["Ordinary average", both(r.once)], ["This page's test", both(r.ours), true]], 1, pct);
  $("rampNote").textContent = `Share of 2,000 reruns that named a winner. The ordinary average made the identical model look ${num(-r.pooled_difference_per_100)} points better per 100 flights.`;
  const v2 = R.tests["v1 against v2"].ours, wait = R.tests["v1 against v2, six months, at least four weeks"].ours;
  $("early").textContent = pct(v2.worse); $("late").textContent = pct(wait.worse); $("right").textContent = pct(wait.better);
  const gap = Object.values(R.v2_minus_v1_by_month), top = 22, unit = 34;
  $("months").innerHTML = gap.map((g, k) => { const zero = top + 1 * unit + 12, a = Math.abs(g) * unit; return `<div><u style="top:${zero}px"></u><i class="${g < 0 ? "good" : ""}" style="top:${g < 0 ? zero : zero - a}px;height:${a}px;border-radius:${g < 0 ? "0 0 4px 4px" : "4px 4px 0 0"}"></i><b style="top:${g < 0 ? zero + a + 2 : zero - a - 24}px">${signed(g)}</b><span style="top:${g < 0 ? zero - 24 : zero + 2}px">${["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][k]}</span></div>`; }).join("");

  // ---- start, or pick up where a page update interrupted ----
  function boot(saved) {
    clear();
    if (saved && Array.isArray(saved.actions)) {
      for (const [at, kind, value] of saved.actions) { if (test && test.status === "running") run(at); act(kind, value); }
      if (test && test.status === "running") run(saved.i);
      for (const id of ["share", "wait"]) $(id).value = saved[id];
      if (saved.pick) $("v" + saved.pick).checked = true;
    } else { begin(); run(D.dayEnds[17]); }
    draw();
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ actions, i, share: $("share").value, wait: $("wait").value, pick: document.querySelector("#versions input:checked")?.value }));
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
  const resize = new ResizeObserver(() => chart());
  resize.observe($("chart"));
}

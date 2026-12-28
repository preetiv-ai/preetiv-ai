{
  const { serve, check, DAY } = window.engine, D = window.DATA, R = D.results;
  const $ = id => document.getElementById(id);
  const people = Object.fromEntries(Object.entries(D.events).map(([who, list]) =>
    [who, list.map(([id, t, amount, is_return]) => ({ id, t, amount, is_return }))]));
  const day = t => new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
  const clock = t => new Date(t * 1000).toLocaleTimeString("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });
  const pounds = n => (n < 0 ? "-£" : "£") + Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (x, d = 1) => (x * 100).toFixed(d) + "%";
  const names = {
    orders_30d: ["Orders, last 30 days", String], orders_90d: ["Orders, last 90 days", String],
    spend_30d: ["Spend, last 30 days", pounds], spend_90d: ["Spend, last 90 days", pounds],
    avg_order_90d: ["Average order, last 90 days", pounds], returns_90d: ["Returns, last 90 days", String],
    days_since_order: ["Days since last order", n => n < .1 ? n.toFixed(3) : n.toFixed(1)],
  };
  const show = (name, v) => v === null ? "none" : names[name][1](v);
  const why = {
    "stale": a => `The snapshot was right at ${clock(a.at)} on ${day(a.at)}, but time has moved on since.`,
    "never computed": () => "The last refresh was before this customer’s first order, so the snapshot has nothing.",
    "missing event": () => "The live copy holds fewer events than the training copy.",
    "extra event": () => "The live copy holds more events than the training copy.",
    "calculation": () => "Both copies hold the same events but reach different answers.",
  };

  // --- the interactive part ---
  $("who").innerHTML = Object.keys(people).map(w => `<option value="${w}">Customer ${w}</option>`).join("");
  const setup = () => {
    const v = $("how").value;
    return v === "live" ? {} : isNaN(v) ? { fault: v } : { every: +v };
  };
  const events = () => people[$("who").value];
  const orders = () => events().filter(e => !e.is_return);

  function range() {
    const list = events(), s = $("at");
    s.min = list[0].t - 5 * DAY; s.max = list.at(-1).t + 40 * DAY;
  }
  function jump(way) {
    const now = +$("at").value, stops = orders().map(e => e.t + 60);
    const to = way > 0 ? stops.find(t => t > now + 59) : stops.findLast(t => t < now - 59);
    if (to) { $("at").value = to; draw(); }
  }

  function draw() {
    const t = +$("at").value, list = events(), how = setup();
    const answer = serve(D.features, list, t, how), { truth, wrong, cause } = check(D.features, list, t, answer);
    const box = $("verdict");
    box.className = wrong.length ? "bad" : "";
    box.innerHTML = wrong.length
      ? `<b>${wrong.length} of ${D.features.length} values differ. Cause: ${cause}</b>${why[cause](answer)}`
      : `<b>All ${D.features.length} values match</b>The model is served exactly what it would have been trained on.`;
    $("vals").innerHTML = D.features.map(f =>
      `<tr class="${wrong.includes(f.name) ? "bad" : ""}"><td>${names[f.name][0]}</td><td>${show(f.name, truth[f.name])}</td><td>${show(f.name, answer.values[f.name])}</td></tr>`).join("");
    timeline(t, list, how, answer);
  }

  function timeline(t, list, how, answer) {
    const svg = $("line"), W = svg.clientWidth || 700, H = 230, base = 168, from = t - 100 * DAY, to = t + 22 * DAY;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const x = s => (s - from) / (to - from) * W, X = x(t);
    const near = list.filter(e => e.t >= from && e.t <= to);
    const top = Math.max(200, ...list.map(e => Math.abs(e.amount)));
    const lastOrder = list.filter(e => e.t <= t && !e.is_return).at(-1);
    const unseen = e => e.t <= t && (answer.at === null || e.t > answer.at || (how.fault === "lost" && e === lastOrder));
    let s = `<rect x="${x(t - 90 * DAY)}" y="34" width="${X - x(t - 90 * DAY)}" height="${base - 34}" fill="var(--wash)"/>
      <line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--line)"/>`;
    for (const [d, y] of [[90, base + 22], [30, base + 42]]) {
      const a = x(t - d * DAY);
      s += `<path d="M${a} ${y - 5}V${y}H${X}V${y - 5}" fill="none" stroke="var(--soft)"/><text x="${a + 6}" y="${y + 14}">${d} days</text>`;
    }
    for (const e of near) {
      const px = x(e.t), h = 8 + Math.sqrt(Math.abs(e.amount) / top) * 100, later = e.t > t;
      const col = later ? "var(--line)" : e.is_return ? "var(--b)" : "var(--a)";
      s += `<g data-tip="${day(e.t)}: ${e.is_return ? "return" : "order"} of ${pounds(Math.abs(e.amount))}${later ? " (later, so neither copy may use it)" : unseen(e) ? " (not in the live copy)" : ""}">
        <rect x="${px - 12}" y="34" width="24" height="${base - 34}" fill="transparent"/>
        <line x1="${px}" x2="${px}" y1="${base}" y2="${base - h}" stroke="${col}" stroke-width="2"/>
        ${unseen(e) ? `<circle cx="${px}" cy="${base - h}" r="11" fill="var(--mark)"/>` : ""}
        <circle cx="${px}" cy="${base - h}" r="6" fill="${col}" stroke="var(--bg)" stroke-width="2"/></g>`;
    }
    if (how.every && answer.at !== null) {
      const sx = Math.max(1, x(answer.at));
      s += `<line x1="${sx}" x2="${sx}" y1="34" y2="${base}" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
    }
    s += `<line x1="${X}" x2="${X}" y1="24" y2="${base + 6}" stroke="var(--ink)" stroke-width="2"/>
      <text x="${X}" y="16" text-anchor="end" style="fill:var(--ink);font-weight:700">Asked ${day(t)}, ${clock(t)}</text>
      <text x="${W}" y="${base + 22}" text-anchor="end">later</text>`;
    svg.innerHTML = s;
  }

  $("line").insertAdjacentHTML("afterend", `<p class="soft" id="key" style="margin:0;display:flex;flex-wrap:wrap;gap:4px 18px">${
    [["var(--a)", "Order"], ["var(--b)", "Return"], ["var(--mark)", "Not in the live copy"], ["var(--line)", "Not happened yet"]]
      .map(([c, n]) => `<span><i style="display:inline-block;width:11px;height:11px;border-radius:9px;background:${c};margin-inline-end:6px"></i>${n}</span>`).join("")
  }<span>Dashed line: last refresh</span></p>`);

  function start(saved) {
    $("how").value = saved.how || "86400";
    if (people[saved.who]) $("who").value = saved.who;
    range();
    const list = orders();
    $("at").value = saved.at || list[Math.floor(list.length * .6)].t + 60;
    draw();
  }
  $("who").addEventListener("change", () => { range(); const l = orders(); $("at").value = l[Math.floor(l.length * .6)].t + 60; draw(); });
  $("how").addEventListener("change", draw);
  $("at").addEventListener("input", draw);
  $("prev").addEventListener("click", () => jump(-1));
  $("next").addEventListener("click", () => jump(1));
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ who: $("who").value, how: $("how").value, at: $("at").value }));
  hot?.ready ? hot.ready(d => start(d || {})) : start(hot?.data || {});
  const size = new ResizeObserver(() => draw());
  size.observe($("line"));

  // --- measured results ---
  const [near, any] = R.uses, pick = (u, e) => u.refresh.find(r => r.every === e), signed = x => (x > 0 ? "+" : "") + x.toFixed(3);
  $("lead").textContent = `The model predicts whether a customer orders again within 30 days. Asked a minute after an order, a snapshot refreshed every hour is wrong ${pct(pick(near, "Hourly").wrong, 0)} of the time and accuracy drops from ${near.auc.toFixed(2)} to ${pick(near, "Hourly").auc.toFixed(2)}. Train on values that are just as old and it returns to ${pick(near, "Hourly").matched_auc.toFixed(2)}. Asked at a random moment, a daily snapshot is wrong ${pct(pick(any, "Daily").wrong, 0)} of the time and accuracy barely moves.`;
  $("stale").innerHTML = R.uses.map(u => `<div><h3>Asked ${u.name.toLowerCase()}</h3><p class="soft" style="margin:0 0 8px">Share of ${u.test_rows.toLocaleString("en-GB")} answers that were wrong, by refresh</p>${
    u.refresh.map(r => `<div class="row" tabindex="0" data-tip="${r.every} refresh: ${pct(r.wrong, 2)} wrong, AUC ${r.auc.toFixed(3)}"><span>${r.every}</span><span class="track"><span class="fill" style="width:${r.wrong * 78}%"></span><span>${pct(r.wrong)}</span></span></div>`).join("")}</div>`).join("");
  $("auc").innerHTML = R.uses.map(u => `<tr><td>${u.name}</td><td>Live</td><td>${u.auc.toFixed(3)}</td><td></td><td></td></tr>` +
    u.refresh.map(r => `<tr><td></td><td>${r.every}</td><td>${r.auc.toFixed(3)}</td><td>${signed(r.change)} (${signed(r.low)} to ${signed(r.high)})</td><td>${r.matched_auc.toFixed(3)}</td></tr>`).join("")).join("");
  $("leak").innerHTML = [["What testing promised", any.leak.promised, ""], ["What it did in use", any.leak.delivered, "hit"], ["Trained on correct history", any.auc, ""]]
    .map(([n, v, c]) => `<div><b class="${c}">${v.toFixed(2)}</b>${n}</div>`).join("") + `<p class="soft" style="flex:1 1 100%;margin:0">AUC, asked at a random moment, ${any.test_rows.toLocaleString("en-GB")} test requests.</p>`;
  $("faultlead").textContent = `All ${R.orders.toLocaleString("en-GB")} orders and returns were replayed through the live store in time order, with ${R.live.checked.toLocaleString("en-GB")} questions along the way. With nothing broken, ${R.live.wrong === 0 ? "every answer matched" : R.live.wrong + " answers differed from"} training. Then the feed was broken on purpose.`;
  $("faults").innerHTML = R.faults.map(f => `<tr><td>${f.name}</td><td>${f.wrong.toLocaleString("en-GB")} (${pct(f.wrong / f.checked)})</td><td>${Object.entries(f.causes).map(([c, n]) => Object.keys(f.causes).length > 1 ? `${c} ${n.toLocaleString("en-GB")}` : c).join(", ") || "none, as it should be"}</td></tr>`).join("");

  // --- hover and keyboard notes ---
  const tip = $("tip");
  const place = (el, x, y) => { tip.textContent = el.dataset.tip; tip.hidden = false;
    tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + "px"; };
  document.addEventListener("pointermove", e => { const el = e.target.closest?.("[data-tip]"); el ? place(el, e.clientX, e.clientY) : tip.hidden = true; });
  document.addEventListener("focusin", e => { const el = e.target.closest?.("[data-tip]"); if (el) { const b = el.getBoundingClientRect(); place(el, b.left + 80, b.top); } else tip.hidden = true; });
}

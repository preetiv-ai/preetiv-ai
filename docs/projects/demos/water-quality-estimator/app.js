{
  const data = window.WATER, $ = (id) => document.getElementById(id);
  const [WIDTH, HEIGHT] = data.size;
  const MACRON = { Okareka: "Ōkareka", Okaro: "Ōkaro", Okataina: "Ōkataina", Rotoma: "Rotomā", Rotomahana: "Rotomāhana" };
  const title = (lake) => MACRON[lake] || lake;
  const RAMPS = { // one hue each, pale to dark
    chl: [[238, 246, 214], [184, 221, 140], [104, 181, 90], [28, 125, 62], [6, 72, 44], [3, 36, 28]],
    turb: [[250, 240, 220], [238, 205, 150], [214, 155, 88], [170, 104, 48], [115, 62, 26], [62, 30, 12]],
  };
  const SCALES = { chl: { range: [0.4, 60], ticks: [1, 3, 10, 30], unit: "mg/m³" }, turb: { range: [1, 30], ticks: [1, 3, 10, 30], unit: "NTU" } };
  const state = { measure: "chl", day: data.dates.length - 1, lake: "Rotorua" };
  const pictures = new Map();
  let lakeOf = null;

  const colour = (measure, share) => {
    const ramp = RAMPS[measure], at = Math.min(Math.max(share, 0), 1) * (ramp.length - 1), i = Math.min(Math.floor(at), ramp.length - 2);
    return ramp[i].map((c, k) => Math.round(c + (ramp[i + 1][k] - c) * (at - i)));
  };
  const decode = (code, [low, high]) => Math.exp(Math.log(low) + (code - 1) / 254 * Math.log(high / low));
  const shareOf = (value, [low, high]) => Math.log(value / low) / Math.log(high / low);
  const dayName = (day) => new Date(day + "T00:00").toLocaleDateString("en-NZ", { day: "numeric", month: "short", year: "numeric" });
  const number = (v) => v >= 10 ? v.toFixed(0) : v.toFixed(1);
  const show = (v, measure) => v == null ? "–" : measure === "turb" && v < 1 ? "under 1" : number(v);

  async function pixels(file) {
    if (!pictures.has(file)) pictures.set(file, (async () => {
      const reply = await fetch(`maps/${file}.png`);
      if (!reply.ok) throw new Error(`${file}: ${reply.status}`);
      const bitmap = await createImageBitmap(await reply.blob(), { colorSpaceConversion: "none" });
      const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
      const brush = canvas.getContext("2d", { willReadFrequently: true });
      brush.drawImage(bitmap, 0, 0);
      return brush.getImageData(0, 0, WIDTH, HEIGHT).data;
    })().catch((error) => { pictures.delete(file); throw error; }));
    return pictures.get(file);
  }

  async function drawMap() {
    const { day, measure } = state, chosen = data.dates[day];
    let shades, lakes;
    try {
      [shades, lakes] = await Promise.all([pixels(chosen.date), pixels("lakes")]);
    } catch {
      $("keyNote").textContent = "This day's map did not load. Check your connection and pick the day again.";
      return;
    }
    if (day !== state.day || measure !== state.measure) return; // a newer choice is on its way
    if (!lakeOf) { lakeOf = lakes; placeNames(); }
    const canvas = $("canvas"), brush = canvas.getContext("2d"), image = brush.createImageData(WIDTH, HEIGHT);
    const channel = measure === "chl" ? 0 : 1, coded = measure === "chl" ? data.chlRange : data.turbRange;
    const none = getComputedStyle($("ramp")).getPropertyValue("--none");
    const blank = document.createElement("span");
    blank.style.color = none; $("map").append(blank);
    const grey = getComputedStyle(blank).color.match(/[\d.]+/g).slice(0, 3).map(Number);
    blank.remove();
    const table = Array.from({ length: 256 }, (_, code) => code ? colour(measure, shareOf(decode(code, coded), SCALES[measure].range)) : grey);
    for (let i = 0; i < lakes.length; i += 4) {
      if (!lakes[i]) continue;
      const [r, g, b] = table[shades[i + channel]];
      image.data[i] = r; image.data[i + 1] = g; image.data[i + 2] = b; image.data[i + 3] = 255;
    }
    brush.putImageData(image, 0, 0);
  }

  function placeNames() {
    const boxes = data.lakes.map(() => ({ left: WIDTH, right: 0, bottom: 0 }));
    for (let i = 0; i < lakeOf.length; i += 4) {
      if (!lakeOf[i]) continue;
      const box = boxes[lakeOf[i] / 10 - 1], x = (i / 4) % WIDTH, y = Math.floor(i / 4 / WIDTH);
      box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.bottom = Math.max(box.bottom, y);
    }
    $("names").replaceChildren(...data.lakes.map((lake, i) => {
      const label = document.createElement("span");
      label.textContent = title(lake); label.dataset.lake = lake;
      label.style.left = `${(boxes[i].left + boxes[i].right) / 2 / WIDTH * 100}%`;
      label.style.top = `${boxes[i].bottom / HEIGHT * 100 + 0.5}%`;
      return label;
    }));
    markName();
  }
  const markName = () => $("names").childNodes.forEach((n) => n.classList.toggle("on", n.dataset.lake === state.lake));

  function drawKey() {
    const { range, ticks, unit } = SCALES[state.measure], brush = $("ramp").getContext("2d");
    for (let x = 0; x < 256; x++) { brush.fillStyle = `rgb(${colour(state.measure, x / 255)})`; brush.fillRect(x, 0, 1, 1); }
    $("ticks").replaceChildren(...ticks.map((t) => {
      const mark = document.createElement("span");
      mark.textContent = t;
      mark.style.left = `${shareOf(t, range) * 100}%`;
      return mark;
    }));
    $("keyNote").textContent = `In ${unit}. Darker means ${state.measure === "chl" ? "more algae" : "cloudier water"}. Grey means cloud, glare${state.measure === "chl" ? " or no field samples to work from" : " or haze"}.`;
  }

  const SVG = "http://www.w3.org/2000/svg";
  function add(parent, kind, attributes, text) {
    const node = document.createElementNS(SVG, kind);
    for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v);
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  }

  /** Shows the nearest point's details as the pointer or finger moves. Points are {x, y, lines}. */
  function hover(svg, points) {
    const tip = svg.nextElementSibling;
    svg.onpointermove = svg.onpointerdown = (event) => {
      const box = svg.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
      const near = points.reduce((best, p) => { const d = Math.hypot(p.x - x, p.y - y); return d < best.d ? { d, p } : best; }, { d: 40 }).p;
      tip.hidden = !near;
      if (!near) return;
      tip.replaceChildren(...near.lines.map((line) => Object.assign(document.createElement("div"), { textContent: line })));
      tip.style.left = `${Math.max(0, Math.min(near.x + 12, box.width - tip.offsetWidth))}px`;
      tip.style.top = `${Math.max(0, near.y - tip.offsetHeight - 10)}px`;
    };
    svg.onpointerleave = () => { tip.hidden = true; };
  }

  function drawHistory() {
    const svg = $("history"), width = svg.clientWidth, height = svg.clientHeight, left = 34, bottom = 24, lake = state.lake;
    svg.replaceChildren();
    const field = (data.samples[lake] || []), sat = data.dates.filter((d) => d.lakes[lake]?.[0] != null).map((d) => [d.date, d.lakes[lake][0]]);
    if (!field.length) {
      add(svg, "text", { x: 0, y: 30 }, "Too few field samples for this lake.");
      return hover(svg, []);
    }
    const values = [...field, ...sat].map((p) => p[1]), low = Math.min(...values) * 0.8, high = Math.max(...values) * 1.2;
    const start = Date.parse("2015-01-01"), end = Date.parse("2027-01-01");
    const x = (day) => left + (Date.parse(day) - start) / (end - start) * (width - left - 10);
    const y = (v) => 10 + (1 - Math.log(v / low) / Math.log(high / low)) * (height - bottom - 20);
    for (const v of [0.5, 1, 2, 5, 10, 20, 50, 100].filter((v) => v > low && v < high)) {
      add(svg, "line", { class: "grid", x1: left, x2: width, y1: y(v), y2: y(v) });
      add(svg, "text", { x: left - 6, y: y(v) + 4, "text-anchor": "end" }, v);
    }
    for (const year of [2015, 2017, 2019, 2021, 2023, 2025]) add(svg, "text", { x: x(`${year}-01-01`), y: height - 4 }, year);
    const today = x(data.dates[state.day].date);
    add(svg, "line", { class: "now", x1: today, x2: today, y1: 4, y2: height - bottom });
    add(svg, "polyline", { class: "path", points: sat.map(([d, v]) => `${x(d)},${y(v)}`).join(" ") });
    for (const [d, v] of field) add(svg, "circle", { class: "field", cx: x(d), cy: y(v), r: 3 });
    for (const [d, v] of sat) add(svg, "circle", { class: "sat", cx: x(d), cy: y(v), r: 5 });
    hover(svg, [...field.map(([d, v]) => ({ x: x(d), y: y(v), lines: [`${number(v)} mg/m³`, `Field sample, ${dayName(d)}`] })),
      ...sat.map(([d, v]) => ({ x: x(d), y: y(v), lines: [`${number(v)} mg/m³`, `Satellite, ${dayName(d)}`] }))]);
  }

  function drawScatter() {
    const svg = $("scatter"), width = svg.clientWidth, height = svg.clientHeight, left = 34, bottom = 40, low = 0.4, high = 80;
    svg.replaceChildren();
    const x = (v) => left + Math.log(v / low) / Math.log(high / low) * (width - left - 12);
    const y = (v) => 8 + (1 - Math.log(v / low) / Math.log(high / low)) * (height - bottom - 8);
    for (const v of [1, 3, 10, 30]) {
      add(svg, "line", { class: "grid", x1: left, x2: width, y1: y(v), y2: y(v) });
      add(svg, "text", { x: left - 6, y: y(v) + 4, "text-anchor": "end" }, v);
      add(svg, "text", { x: x(v), y: height - 22, "text-anchor": "middle" }, v);
    }
    add(svg, "text", { x: (left + width) / 2, y: height - 4, "text-anchor": "middle" }, "Field sample");
    add(svg, "text", { x: left + 6, y: 20 }, "Estimate");
    add(svg, "line", { class: "equal", x1: x(low), y1: y(low), x2: x(high), y2: y(high) });
    add(svg, "text", { x: x(20), y: y(48), "text-anchor": "end" }, "Perfect match");
    const points = data.results.chlorophyll.points.map((p) => ({ x: x(p.chl), y: y(p.estimate),
      lines: [`${title(p.lake)}, ${dayName(p.date)}`, `Field ${number(p.chl)}, estimate ${number(p.estimate)}`, `Usual for the lake ${number(p.usual)}`] }));
    for (const p of points) add(svg, "circle", { class: "sat", cx: p.x, cy: p.y, r: 5 });
    hover(svg, points);
  }

  function drawResults() {
    const { chlorophyll: chl, turbidity: turb } = data.results;
    const rows = [["usual_plus_satellite", "This tool: usual value plus satellite"], ["usual", "Usual value for the lake and season, no satellite"],
      ["satellite_only", "Satellite only, not told which lake"], ["global_field_data_only", "Trained on worldwide field data only"]];
    const errors = rows.map(([key]) => chl.scores[key].within_3_days.typical_error_pct), most = Math.max(...errors);
    $("bars").replaceChildren(...rows.map(([key, label], i) => {
      const row = document.createElement("div"), line = document.createElement("div"), bar = document.createElement("i");
      row.className = key === "usual_plus_satellite" ? "bar main" : "bar";
      bar.style.width = `${errors[i] / most * 80}%`;
      line.append(bar, `${errors[i]}%`);
      row.append(label, line);
      return row;
    }));
    const near = chl.scores.usual_plus_satellite.same_or_next_day, nearUsual = chl.scores.usual.same_or_next_day, [from, to] = chl.error_cut_95pct_range;
    $("cut").textContent = `Adding the satellite cut the overall error by about ${Math.round(chl.error_cut_pct)}%, but with so few days the true effect could be anywhere from ${Math.abs(Math.round(from))}% worse to ${Math.round(to)}% better. ` +
      `On the ${near.n} samples taken within a day of the image it did worse: ${near.typical_error_pct}% off, against ${nearUsual.typical_error_pct}% for the usual value.`;
    $("turbN").textContent = turb.with_gain.n; $("surveys").textContent = turb.surveys; $("turbErr").textContent = `${turb.with_gain.typical_error_pct}%`;
  }

  function update() {
    const day = data.dates[state.day], [chl, turb] = day.lakes[state.lake] || [null, null];
    $("day").value = state.day; $("dayText").textContent = dayName(day.date); $("day").setAttribute("aria-valuetext", dayName(day.date));
    $("prev").disabled = state.day === 0; $("next").disabled = state.day === data.dates.length - 1;
    $("showChl").setAttribute("aria-pressed", state.measure === "chl"); $("showTurb").setAttribute("aria-pressed", state.measure === "turb");
    $("lake").value = state.lake;
    $("chlNow").textContent = show(chl, "chl"); $("turbNow").textContent = show(turb, "turb");
    const past = (data.samples[state.lake] || []).map((s) => s[1]).sort((a, b) => a - b);
    const rank = past.filter((v) => v < chl).length / past.length;
    $("verdict").textContent = !day.lakes[state.lake] ? "This lake was hidden by cloud or glare that day." : chl == null ? "Too few field samples to estimate chlorophyll here." :
      `Middle of the lake's field samples, 2015 to 2019: ${number(past[Math.floor(past.length / 2)])}. This day's estimate is higher than ${Math.round(rank * 100)}% of them.`;
    $("rows").replaceChildren(...data.dates.filter((d) => d.lakes[state.lake]).map((d) => {
      const row = document.createElement("tr");
      for (const text of [dayName(d.date), show(d.lakes[state.lake][0], "chl"), show(d.lakes[state.lake][1], "turb")]) row.insertCell().textContent = text;
      return row;
    }));
    markName(); drawKey(); drawHistory(); drawMap();
  }
  const set = (change) => { Object.assign(state, change); update(); };

  $("canvas").width = WIDTH; $("canvas").height = HEIGHT;
  $("day").max = data.dates.length - 1;
  $("lake").replaceChildren(...data.lakes.map((lake) => new Option(title(lake), lake)));
  $("showChl").onclick = () => set({ measure: "chl" });
  $("showTurb").onclick = () => set({ measure: "turb" });
  $("prev").onclick = () => set({ day: state.day - 1 });
  $("next").onclick = () => set({ day: state.day + 1 });
  $("day").oninput = (event) => set({ day: Number(event.target.value) });
  $("lake").onchange = (event) => set({ lake: event.target.value });
  $("canvas").onclick = (event) => {
    if (!lakeOf) return;
    const x = Math.floor(event.offsetX / $("canvas").clientWidth * WIDTH), y = Math.floor(event.offsetY / $("canvas").clientHeight * HEIGHT);
    for (let reach = 0; reach <= 12; reach++) // small lakes are easier to hit with some slack
      for (let row = y - reach; row <= y + reach; row++)
        for (let col = x - reach; col <= x + reach; col++) {
          if (row < 0 || col < 0 || row >= HEIGHT || col >= WIDTH) continue;
          const lake = lakeOf[(row * WIDTH + col) * 4];
          if (lake) return set({ lake: data.lakes[lake / 10 - 1] });
        }
  };
  drawResults();
  update();
  const resized = new ResizeObserver(() => { drawHistory(); drawScatter(); });
  resized.observe($("history")); resized.observe($("scatter"));
  new MutationObserver(drawMap).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", drawMap);
}

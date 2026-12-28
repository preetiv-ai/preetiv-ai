{
  const $ = (id) => document.getElementById(id);
  // The same colours as gradcam_tool/render.py
  const STOPS = [[13, 8, 135], [84, 2, 163], [139, 10, 165], [185, 50, 137], [219, 92, 104], [244, 136, 73], [254, 188, 43], [240, 249, 33]];
  const models = Object.values(DATA.results.models);
  const state = { photo: 0, name: null, model: 0, method: "gradcam", strength: 55, blocks: false };
  const images = DATA.photos.map((p) => Object.assign(new Image(), { src: p.file, onload: () => draw() }));

  const percent = (p) => (p < 0.01 ? "under 1%" : `${Math.round(p * 100)}%`);

  function colour(v) {
    const at = Math.min(Math.max(v, 0), 1) * (STOPS.length - 1);
    const i = Math.min(Math.floor(at), STOPS.length - 2);
    return STOPS[i].map((c, k) => c + (STOPS[i + 1][k] - c) * (at - i));
  }

  // Enlarge the grid the way the Python tool does: straight lines between cell centres.
  function sample(map, h, w, y, x) {
    const cy = Math.min(Math.max(y * h - 0.5, 0), h - 1);
    const cx = Math.min(Math.max(x * w - 0.5, 0), w - 1);
    const y0 = Math.floor(cy), x0 = Math.floor(cx);
    const y1 = Math.min(y0 + 1, h - 1), x1 = Math.min(x0 + 1, w - 1);
    const fy = cy - y0, fx = cx - x0;
    const top = map[y0 * w + x0] * (1 - fx) + map[y0 * w + x1] * fx;
    const bottom = map[y1 * w + x0] * (1 - fx) + map[y1 * w + x1] * fx;
    return top * (1 - fy) + bottom * fy;
  }

  const view = () => DATA.photos[state.photo].models[state.model];
  const chosen = () => view().classes.find((c) => c.name === state.name) ?? view().classes[0];

  function draw() {
    const canvas = $("view"), ctx = canvas.getContext("2d"), side = canvas.width;
    const image = images[state.photo];
    if (!image.complete || !image.naturalWidth) return;
    ctx.drawImage(image, 0, 0, side, side);
    const [h, w] = view().grid, map = chosen().maps[state.method];
    const n = 224, heat = new Float32Array(n * n);
    let top = 0;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = state.blocks
          ? map[Math.floor((y * h) / n) * w + Math.floor((x * w) / n)]
          : sample(map, h, w, (y + 0.5) / n, (x + 0.5) / n);
        heat[y * n + x] = v;
        top = Math.max(top, v);
      }
    const layer = document.createElement("canvas");
    layer.width = layer.height = n;
    const pixels = new ImageData(n, n);
    heat.forEach((v, i) => pixels.data.set([...colour(v / (top || 1)), 255], i * 4));
    layer.getContext("2d").putImageData(pixels, 0, 0);
    ctx.globalAlpha = state.strength / 100;
    ctx.imageSmoothingEnabled = !state.blocks;
    ctx.drawImage(layer, 0, 0, side, side);
    ctx.globalAlpha = 1;
  }

  const row = (label, share, text, colour) =>
    `<div class="row"><span>${label}</span><div class="track"><i style="width:${Math.max(share * 100, 0)}%;--c:${colour}"></i></div><b>${text}</b></div>`;

  function render() {
    const photo = DATA.photos[state.photo], v = view(), c = chosen();
    $("photos").innerHTML = DATA.photos
      .map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === state.photo}"><img src="${p.file}" alt="${p.caption}"></button>`)
      .join("");
    $("classes").innerHTML = v.classes
      .map((k, i) => `<button type="button" data-i="${i}" aria-pressed="${k === c}"><span>${k.name}</span><b>${percent(k.prob)}</b><i style="width:${Math.max(k.prob * 100, 0.5)}%"></i></button>`)
      .join("");
    $("view").setAttribute("aria-label", `${photo.caption}, with a heatmap for "${c.name}"`);
    $("note").textContent =
      c.prob < 0.01
        ? `${models[state.model].label} gives "${c.name}" under 1%, so this only shows its faint evidence for it.`
        : `Bright areas are what ${models[state.model].label} used for "${c.name}".`;
    const wide = (p) => (p < 0.01 ? "<1%" : percent(p));
    const verdict =
      c.prob < 0.01 ? "The chance is too low to test this map."
      : c.hot < c.cool ? "Hiding the hot area hurt the answer more, so this map passes."
      : "Hiding the hot area didn't hurt the answer more, so don't trust this map.";
    $("tests").innerHTML =
      row("Whole photo", c.prob, wide(c.prob), "var(--soft)") +
      row("Hottest fifth blurred", c.hot, wide(c.hot), "var(--hot)") +
      row("Coolest fifth blurred", c.cool, wide(c.cool), "var(--soft)") +
      `<p>${state.method === "gradcam" ? verdict : "These figures are for the Grad-CAM map. Switch the method back to see it."}</p>`;
    draw();
  }

  function pressAgain(id, i) { // the buttons were redrawn, so put the keyboard focus back
    $(id).querySelector(`[data-i="${i}"]`)?.focus({ preventScroll: true });
  }
  $("photos").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    state.photo = +b.dataset.i;
    state.name = null;
    render();
    pressAgain("photos", b.dataset.i);
  });
  $("classes").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    state.name = view().classes[+b.dataset.i].name;
    render();
    pressAgain("classes", b.dataset.i);
  });
  $("model").addEventListener("change", (e) => { state.model = +e.target.value; render(); });
  $("method").addEventListener("change", (e) => { state.method = e.target.value; render(); });
  $("strength").addEventListener("input", (e) => { state.strength = +e.target.value; draw(); });
  $("blocks").addEventListener("change", (e) => { state.blocks = e.target.checked; draw(); });

  $("model").innerHTML = models.map((m, i) => `<option value="${i}">${m.label}</option>`).join("");
  $("ramp").style.background = `linear-gradient(90deg,${STOPS.map((s) => `rgb(${s})`)})`;

  $("n").textContent = models[0].photos;
  const points = (d) => Math.round(d * 100);
  $("bars").innerHTML = models
    .map((m) => {
      const g = m.scores.gradcam, mid = m.scores.centre;
      const bar = (label, d, colour) => row(label, d, points(d), colour);
      return `<div><h3>${m.label}</h3>${bar("Hottest part", g.drop_hottest, "#febc2b")}${bar("Middle", mid.drop_hottest, "#c79be8")}${bar("Coolest part", g.drop_coolest, "#c79be8")}</div>`;
    })
    .join("");
  const share = (s) => Math.round(s.heat_on_pet * 100);
  const resnet = models[0].scores;
  $("guess").textContent = `On ResNet-18, ${share(resnet.gradcam)}% of the heat landed on the pet. A blob drawn in the middle of every photo scored ${share(resnet.centre)}%, because people centre their pets.`;

  const hot = window.claude?.hot;
  hot?.snapshot?.(() => state);
  const start = (saved) => {
    Object.assign(state, saved);
    for (const id of ["model", "method", "strength"]) $(id).value = state[id];
    $("blocks").checked = state.blocks;
    render();
  };
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}

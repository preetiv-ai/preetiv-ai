{
  const R = RESULTS, $ = id => document.getElementById(id);
  const NAMES = {
    "real": "Real only",
    "real+edits": "Real, mirrored and shifted",
    "real+own": "Real + generated",
    "real+own+edits": "Real + generated, mirrored and shifted",
    "own only": "Generated only",
    "real+pretrained": "Real + big generator",
    "real+pretrained+edits": "Real + big generator, mirrored and shifted",
    "pretrained only": "Big generator only",
    "real+more-real": "Real + 500 more real per label",
    "real+more-real+edits": "Real + 500 more real, mirrored and shifted",
  };
  const signed = x => (x < 0 ? "−" : "+") + Math.abs(x).toFixed(1);
  const row = (size, mix) => R.summary.find(r => r.size === size && r.mix === mix);
  const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

  // Draw 28x28 grey images side by side, with a gap.
  function paint(canvas, pixels, picks, columns, gap = 2) {
    canvas.width = columns * (28 + gap) - gap;
    canvas.height = Math.ceil(picks.length / columns) * (28 + gap) - gap;
    const context = canvas.getContext("2d");
    picks.forEach((from, at) => {
      const tile = context.createImageData(28, 28);
      for (let p = 0; p < 784; p++) {
        tile.data.fill(pixels[from * 784 + p], p * 4, p * 4 + 3);
        tile.data[p * 4 + 3] = 255;
      }
      context.putImageData(tile, at % columns * (28 + gap), Math.floor(at / columns) * (28 + gap));
    });
  }

  function chart(size) {
    const rows = Object.keys(NAMES).map(mix => row(size, mix)).filter(Boolean).sort((a, b) => b.test - a.test);
    const all = rows.flatMap(r => r.by_draw), lo = Math.floor(Math.min(...all)) - 1, hi = Math.ceil(Math.max(...all)) + 1;
    const x = v => (100 * (v - lo) / (hi - lo)).toFixed(2) + "%", base = row(size, "real").test;
    const step = hi - lo > 16 ? 5 : hi - lo > 8 ? 2 : 1, marks = [];
    for (let v = Math.ceil((lo + .5) / step) * step; v < hi; v += step) marks.push(v);
    $("chart").innerHTML = rows.map(r => `<div class="row ${r.mix.includes("own") ? "made" : ""}" title="${r.by_draw.map(d => d.toFixed(1)).join(", ")}% in the three repeats">
      <b>${NAMES[r.mix]}</b><div class="track"><i class="base" style="left:${x(base)}"></i>${r.by_draw.map(d => `<i class="tick" style="left:${x(d)}"></i>`).join("")}<i class="dot" style="left:${x(r.test)}"></i></div>
      <div class="value">${r.test.toFixed(1)}% <small>${r.mix === "real" ? "" : signed(r.gain)}</small></div></div>`).join("")
      + `<div class="row axis"><span></span><div class="track">${marks.map(v => `<i style="left:${x(v)}">${v}%</i>`).join("")}</div><span></span></div>`;
  }

  function gallery(size) {
    const g = R.gallery[size], n = R.shown, made = bytes(g.made), closest = bytes(g.closest);
    $("gallery").innerHTML = R.labels.map((label, c) => `<div><h3>${label}</h3><div class="pair"><span>Generated</span><canvas id="m${c}" role="img" aria-label="Generated: ${label}"></canvas><span class="small">Closest real</span><canvas id="k${c}" role="img" aria-label="Closest real pictures"></canvas></div></div>`).join("");
    R.labels.forEach((_, c) => {
      const picks = Array.from({length: n}, (_, i) => c * n + i);
      paint($("m" + c), made, picks, n);
      paint($("k" + c), closest, picks, n);
    });
    const s = R.images.sets.find(s => s.size === size);
    $("gallery-text").textContent = `Under each generated picture is the most similar one from the real set its generator learned from. The typical gap is ${s.gap} grey levels per pixel, against ${s.gap_unseen_real} for real pictures it never saw${s.gap < .75 * s.gap_unseen_real ? ", so it is partly copying" : ""}. A strong classifier sees the intended label in ${s.recognised}% of them, against ${R.images.real_test_recognised}% for real pictures.`;
  }

  function labels(size) {
    const a = row(size, "real").per_label, b = row(size, "real+own").per_label;
    const change = R.labels.map((label, c) => [label, b[c] - a[c]]).sort((p, q) => q[1] - p[1]);
    const top = Math.max(...change.map(c => Math.abs(c[1])));
    $("labels").innerHTML = change.map(([label, d]) => `<div class="lab"><span>${label}</span><div class="track"><i class="bar ${d > 0 ? "up" : ""}" style="left:${d > 0 ? 50 : 50 + 50 * d / top}%;width:${50 * Math.abs(d) / top}%"></i><i class="zero"></i></div><span class="value">${signed(d)}</span></div>`).join("");
  }

  function show(size) {
    document.querySelectorAll("#sizes button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.size === size));
    $("chart-title").textContent = `Accuracy when you have ${size} real pictures per label`;
    $("reading").textContent = `“Big generator” is a diffusion model trained on all 60,000 Fashion-MNIST training pictures. It shows what a generator that already knows the subject could add, and is not a fair use of ${size} pictures.`;
    chart(size); gallery(size); labels(size);
  }

  const sizes = [...new Set(R.summary.map(r => r.size))];
  $("sizes").innerHTML = sizes.map(s => `<button id="size-${s}" data-size="${s}">${s}</button>`).join("");
  $("sizes").onclick = e => e.target.dataset.size && show(+e.target.dataset.size);
  const wall = bytes(R.gallery[sizes.at(-1)].made);
  paint($("wall"), wall, Array.from({length: 60}, (_, i) => (i % 10) * R.shown + Math.floor(i / 10)), 10, 1);
  show(sizes[0]);
}

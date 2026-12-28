// DP-SGD and its privacy accounting, small enough to run while you watch.
// The model is one layer: 196 pixels and a constant in, ten digit scores out.
const Engine = (() => {
  const PIXELS = 196, IN = PIXELS + 1, OUT = 10, DELTA = 1e-5;

  // ---- accounting: same method as dpsgd/accountant.py ----
  const LG = [0, 0];
  for (let i = 2; i < 1100; i++) LG[i] = LG[i - 1] + Math.log(i - 1); // LG[n] = log((n-1)!)
  const ORDERS = [...Array(63).keys()].map(i => i + 2).concat(72, 80, 96, 128, 192, 256, 512, 1024);

  function epsilon(q, sigma, steps, delta = DELTA) {
    if (!(sigma > 0)) return Infinity;
    let best = Infinity;
    for (const a of ORDERS) {
      const t = [];
      for (let k = 0; k <= a; k++) {
        t.push(LG[a + 1] - LG[k + 1] - LG[a - k + 1] + k * Math.log(q) +
          (a - k) * Math.log1p(-q) + k * (k - 1) / (2 * sigma * sigma));
      }
      const top = Math.max(...t);
      const rdp = (top + Math.log(t.reduce((s, v) => s + Math.exp(v - top), 0))) / (a - 1);
      best = Math.min(best, steps * rdp + Math.log((a - 1) / a) - (Math.log(delta) + Math.log(a)) / (a - 1));
    }
    return Math.max(best, 0);
  }

  function noiseFor(target, q, steps, delta = DELTA) {
    let lo = 0, hi = 1;
    while (epsilon(q, hi, steps, delta) > target) { lo = hi; hi *= 2; }
    while (hi - lo > 1e-4 * hi) {
      const mid = (lo + hi) / 2;
      if (epsilon(q, mid, steps, delta) <= target) hi = mid; else lo = mid;
    }
    return hi;
  }

  // ---- random numbers: seeded, so a run can be repeated. Not secure noise. ----
  function random(seed) {
    let s = seed >>> 0, spare = null;
    const next = () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const normal = () => {
      if (spare !== null) { const v = spare; spare = null; return v; }
      const r = Math.sqrt(-2 * Math.log(1 - next())), a = 2 * Math.PI * next();
      spare = r * Math.sin(a);
      return r * Math.cos(a);
    };
    return { next, normal };
  }

  // ---- data: 4 bits a pixel, packed into base64 ----
  function unpack(b64, labels) {
    const raw = atob(b64), n = labels.length, x = new Float32Array(n * IN);
    for (let i = 0; i < n; i++) {
      for (let p = 0; p < PIXELS; p++) {
        const byte = raw.charCodeAt((i * PIXELS + p) >> 1);
        x[i * IN + p] = ((p & 1) ? byte & 15 : byte >> 4) / 15;
      }
      x[i * IN + PIXELS] = 1;
    }
    return { x, y: Uint8Array.from(labels, Number), n };
  }

  function scores(w, x, at, out) {
    out.fill(0);
    for (let p = 0; p < IN; p++) {
      const v = x[at + p];
      if (v) for (let c = 0; c < OUT; c++) out[c] += v * w[p * OUT + c];
    }
  }

  function accuracy(w, d) {
    const o = new Float64Array(OUT);
    let hit = 0;
    for (let i = 0; i < d.n; i++) {
      scores(w, d.x, i * IN, o);
      if (o.indexOf(Math.max(...o)) === d.y[i]) hit++;
    }
    return hit / d.n;
  }

  // One person's gradient is (their pixels) x (their error), so its size is
  // |pixels| * |error| and shrinking it is one multiplication.
  // sigma 0 with clip null is ordinary training.
  function trainer({ data, n, q, steps, lr, sigma = 0, clip = 1, seed = 1 }) {
    const w = new Float64Array(IN * OUT), g = new Float64Array(IN * OUT);
    const e = new Float64Array(OUT), rnd = random(seed);
    return {
      w, done: 0, steps,
      step() {
        g.fill(0);
        for (let i = 0; i < n; i++) {
          if (rnd.next() >= q) continue;             // each person drawn by chance
          const at = i * IN;
          scores(w, data.x, at, e);
          const top = Math.max(...e);
          let sum = 0, ee = 0, xx = 0;
          for (let c = 0; c < OUT; c++) sum += e[c] = Math.exp(e[c] - top);
          for (let c = 0; c < OUT; c++) { e[c] = e[c] / sum - (c === data.y[i]); ee += e[c] * e[c]; }
          let scale = 1;
          if (clip !== null) {                       // no one pushes harder than `clip`
            for (let p = 0; p < IN; p++) xx += data.x[at + p] ** 2;
            scale = Math.min(1, clip / Math.max(Math.sqrt(xx * ee), 1e-12));
          }
          for (let p = 0; p < IN; p++) {
            const v = data.x[at + p] * scale;
            if (v) for (let c = 0; c < OUT; c++) g[p * OUT + c] += v * e[c];
          }
        }
        for (let j = 0; j < g.length; j++) {         // noise hides any one push
          const noise = sigma ? sigma * clip * rnd.normal() : 0;
          w[j] -= lr * (g[j] + noise) / (q * n);
        }
        this.done++;
      },
    };
  }

  return { PIXELS, IN, OUT, DELTA, epsilon, noiseFor, random, unpack, accuracy, trainer };
})();
if (typeof module !== 'undefined') module.exports = Engine;

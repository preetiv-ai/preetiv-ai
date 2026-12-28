// The same model and the same three methods as explaincmp/methods.py, written for the browser.
const Engine = D => {
  const n = 10, AGE = 1, WORST = 3, COUNT = 4, NOW = [2, 5, 7];
  const trees = D.model.trees.map(t => ({f: Int8Array.from(t.f), t: Float64Array.from(t.t, v => v === null ? Infinity : v), l: t.l, r: t.r, v: t.v}));

  function chance(x) {
    let z = D.model.base;
    for (const t of trees) {
      let k = 0;
      while (t.l[k] !== k) k = Math.fround(x[t.f[k]]) <= t.t[k] ? t.l[k] : t.r[k];
      z += t.v[k];
    }
    return 1 / (1 + Math.exp(-z));
  }

  // Exact Shapley values: every on/off mix of the ten factors, against 100 comparison customers.
  function shap(x, group = 'all') {
    const bg = D.groups[group], value = new Float64Array(1 << n), row = new Array(n), fact = [1];
    for (let i = 1; i <= n; i++) fact[i] = fact[i - 1] * i;
    for (let m = 0; m < 1 << n; m++) {
      for (const b of bg) {
        for (let i = 0; i < n; i++) row[i] = m >> i & 1 ? x[i] : b[i];
        value[m] += chance(row);
      }
      value[m] /= bg.length;
    }
    const out = new Array(n).fill(0);
    for (let m = 0; m < 1 << n; m++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += m >> i & 1;
      for (let i = 0; i < n; i++) if (!(m >> i & 1)) out[i] += fact[s] * fact[n - s - 1] / fact[n] * (value[m | 1 << i] - value[m]);
    }
    return {weights: out, start: value[0]};
  }

  function randomFrom(seed) {
    const u = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return {u, normal: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())};
  }

  // Weighted ridge regression with an intercept, solved by elimination.
  function ridge(X, y, w) {
    const total = w.reduce((a, b) => a + b, 0), mx = new Array(n).fill(0);
    let my = 0;
    X.forEach((r, k) => { my += w[k] * y[k] / total; for (let i = 0; i < n; i++) mx[i] += w[k] * r[i] / total; });
    const A = Array.from({length: n}, () => new Array(n + 1).fill(0));
    X.forEach((r, k) => { for (let i = 0; i < n; i++) { const a = w[k] * (r[i] - mx[i]); for (let j = 0; j < n; j++) A[i][j] += a * (r[j] - mx[j]); A[i][n] += a * (y[k] - my); } });
    for (let i = 0; i < n; i++) A[i][i] += 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j !== i) { const q = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= q * A[i][k]; }
    return A.map((r, i) => r[n] / r[i]);
  }

  // LIME as in the lime library: invent 5,000 customers, weight them by closeness, fit a straight line.
  function lime(x, {bins = true, samples = 5000, seed = 1} = {}) {
    const R = randomFrom(seed), X = [], y = [], w = [], width = 0.75 * Math.sqrt(n);
    const bin = (i, v) => D.bins[i].edges.filter(e => v > e).length;
    const home = x.map((v, i) => bin(i, v));
    for (let k = 0; k < samples; k++) {
      const row = new Array(n), z = new Array(n);
      for (let i = 0; i < n; i++) {
        if (!k) { row[i] = x[i]; z[i] = bins ? 1 : (x[i] - D.scale.mean[i]) / D.scale.sd[i]; continue; }
        if (!bins) { z[i] = R.normal(); row[i] = z[i] * D.scale.sd[i] + D.scale.mean[i]; continue; }
        const B = D.bins[i];
        let q = R.u(), j = 0;
        while (j < B.freq.length - 1 && q >= B.freq[j]) q -= B.freq[j++];
        const b = B.values[j];
        let v = B.mean[b];
        if (B.max[b] > B.min[b]) for (let c = 0; c < 200; c++) { const t = B.mean[b] + B.std[b] * R.normal(); if (t >= B.min[b] && t <= B.max[b]) { v = t; break; } }
        row[i] = v; z[i] = b === home[i] ? 1 : 0;
      }
      X.push(z); y.push(chance(row));
      let d = 0;
      for (let i = 0; i < n; i++) d += (z[i] - X[0][i]) ** 2;
      w.push(Math.exp(-d / (2 * width * width)));
    }
    return ridge(X, y, w);
  }

  // Share of customers below v, read between stored points.
  function place(i, v) {
    const [xs, ps] = D.places[i];
    if (v <= xs[0]) return ps[0];
    for (let k = 1; k < xs.length; k++) if (v <= xs[k]) return ps[k - 1] + (ps[k] - ps[k - 1]) * (v - xs[k - 1]) / (xs[k] - xs[k - 1]);
    return ps[ps.length - 1];
  }
  const cost = (a, b) => a.reduce((s, v, i) => v === b[i] ? s : s + Math.abs(place(i, v) - place(i, b[i])), 0);

  // Smallest change that gets under the cutoff: every single factor, then every pair, then every three.
  function counterfactual(x, {onlyNow = false, cutoff = D.cutoff} = {}) {
    const allowed = onlyNow ? NOW : [...x.keys()].filter(i => i !== AGE);
    if (chance(x) < cutoff) return x.slice();
    for (let k = 1; k <= 3; k++) {
      let best = null, least = Infinity;
      const row = x.slice(), go = (from, left) => {
        if (!left) {
          if (row[WORST] > 0 !== row[COUNT] > 0) return;
          const c = cost(x, row);
          if (c < least - 1e-9 && chance(row) < cutoff) { least = c; best = row.slice(); }
          return;
        }
        for (let a = from; a <= allowed.length - left; a++) {
          const i = allowed[a];
          for (const v of D.grid[i]) if (v !== x[i]) { row[i] = v; go(a + 1, left - 1); }
          row[i] = x[i];
        }
      };
      go(0, k);
      if (best) return best;
    }
    return null;
  }
  return {chance, shap, lime, counterfactual, cost};
};
if (typeof module !== 'undefined') module.exports = Engine;

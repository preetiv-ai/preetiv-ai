// The parts of driftgen/ that this page needs, for one drift at a time. tests/test_page.py checks them against Python.
const Drift = (() => {
  const sigmoid = x => 1 / (1 + Math.exp(-x));
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const spread = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
  const zscores = a => { const m = mean(a), s = spread(a); return a.map(v => (v - m) / s); };

  // Mulberry32: small seeded random numbers. Batches differ from Python's, the method doesn't.
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function strengths({ pattern = "sudden", start = 1, length = 4 }, batches) {
    return Array.from({ length: batches }, (_, b) => {
      const since = b + 1 - start;
      if (since < 0) return 0;
      if (pattern === "incremental" || pattern === "gradual") return Math.min(1, (since + 1) / length);
      if (pattern === "temporary") return +(since < length);
      if (pattern === "recurring") return +(Math.floor(since / length) % 2 === 0);
      return 1;
    });
  }

  // Weights proportional to exp(slope * gap), with a weighted mean gap of zero.
  function tilt(gap) {
    const weigh = slope => {
      let top = -Infinity, sum = 0;
      for (const g of gap) top = Math.max(top, slope * g);
      const w = gap.map(g => { const v = Math.exp(slope * g - top); sum += v; return v; });
      return w.map(v => v / sum);
    };
    let low = -60, high = 60, w;
    for (let i = 0; i < 50; i++) {
      const slope = (low + high) / 2;
      w = weigh(slope);
      if (w.reduce((s, v, k) => s + v * gap[k], 0) < 0) low = slope; else high = slope;
    }
    return w;
  }

  function rowWeights(table, label, drift, strength) {
    const n = table[label].length;
    if (!strength || !["population", "outcome"].includes(drift.kind)) return Array(n).fill(1 / n);
    if (drift.kind === "population") return tilt(zscores(table[drift.column]).map(z => z - drift.shift * strength));
    const base = mean(table[label]);
    return tilt(table[label].map(y => y - (base + (drift.rate - base) * strength)));
  }

  // Moves the log-odds, then adds one constant so the average chance stays put.
  function newChances(logOdds, push, weights) {
    const average = shift => logOdds.reduce((s, v, i) => s + weights[i] * sigmoid(v + (shift === null ? 0 : push[i] + shift)), 0);
    const goal = average(null);
    let low = -60, high = 60, middle;
    for (let i = 0; i < 45; i++) {
      middle = (low + high) / 2;
      if (average(middle) < goal) low = middle; else high = middle;
    }
    return logOdds.map((v, i) => sigmoid(v + push[i] + middle));
  }

  // Returns the reference and the batches, each as { column: values }.
  function generate(table, logOdds, label, spec) {
    const { drift, batches, batchRows, referenceRows, seed } = spec;
    const names = Object.keys(table), n = logOdds.length;
    const [pick, blend, flip, fault, ref] = [1, 2, 3, 4, 5].map(k => random(seed * 1000 + k));
    const take = rows => Object.fromEntries(names.map(c => [c, rows.map(i => table[c][i])]));
    const reference = take(Array.from({ length: referenceRows }, () => Math.floor(ref() * n)));
    const plan = strengths(drift.when, batches);
    const push = drift.kind === "relationship" ? zscores(table[drift.column]).map(z => drift.size * z) : null;
    const known = new Map();
    const at = s => {
      if (!known.has(s)) {
        const w = rowWeights(table, label, drift, s);
        let total = 0;
        known.set(s, {
          sums: w.map(v => (total += v)),
          chances: push && s ? newChances(logOdds, push.map(p => p * s), w) : null,
        });
      }
      return known.get(s);
    };
    const data = plan.map(level => {
      const acts = [], rows = [], labels = [];
      for (let r = 0; r < batchRows; r++) {
        const coin = blend(), u = pick(), f = flip();
        const s = drift.when.pattern === "gradual" ? +(coin < level) : level;
        const { sums, chances } = at(s);
        let a = 0, b = n - 1;
        while (a < b) { const m = (a + b) >> 1; if (sums[m] > u) b = m; else a = m + 1; }
        let y = table[label][a];
        if (chances) {
          const before = sigmoid(logOdds[a]), after = chances[a];
          if (f < (y ? (before - after) / before : (after - before) / (1 - before))) y = 1 - y;
        }
        acts.push(s); rows.push(a); labels.push(y);
      }
      const batch = take(rows);
      batch[label] = labels;
      if (drift.kind === "measurement") batch[drift.column] = batch[drift.column].map((v, r) => {
        const u = fault();
        return drift.effect === "missing" ? (u < drift.amount * acts[r] ? null : v) : v * (1 + (drift.amount - 1) * acts[r]);
      });
      return batch;
    });
    return { reference, data, plan };
  }

  // Population stability index against the reference: ten equal bins, blanks apart.
  function psi(reference) {
    const numeric = typeof reference.find(v => v !== null) === "number";
    let place, size;
    if (numeric) {
      const sorted = reference.filter(v => v !== null).sort((a, b) => a - b);
      const cut = q => { const p = q * (sorted.length - 1), i = Math.floor(p); return sorted[i] + (p - i) * ((sorted[i + 1] ?? sorted[i]) - sorted[i]); };
      const edges = [...new Set([1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => cut(k / 10)))];
      size = edges.length + 2;
      place = v => v === null ? 0 : 1 + edges.filter(e => e < v).length;
    } else {
      const values = [...new Set(reference)];
      size = values.length + 2;
      place = v => v === null ? 0 : values.includes(v) ? 1 + values.indexOf(v) : size - 1;
    }
    const shares = sample => {
      const counts = Array(size).fill(0);
      for (const v of sample) counts[place(v)]++;
      return counts.map(c => Math.max(c / sample.length, 1e-4));
    };
    const expected = shares(reference);
    return sample => shares(sample).reduce((s, a, i) => s + (a - expected[i]) * Math.log(a / expected[i]), 0);
  }

  // AUC and its variance (Hanley and McNeil).
  function auc(labels, scores) {
    const order = scores.map((_, i) => i).sort((a, b) => scores[a] - scores[b]);
    let ranks = 0, bad = 0;
    for (let i = 0; i < order.length;) {
      let j = i;
      while (j < order.length && scores[order[j]] === scores[order[i]]) j++;
      for (let k = i; k < j; k++) if (labels[order[k]]) { ranks += (i + j + 1) / 2; bad++; }
      i = j;
    }
    const good = order.length - bad, a = (ranks - bad * (bad + 1) / 2) / (bad * good);
    const q1 = a / (2 - a), q2 = 2 * a * a / (1 + a);
    return { value: a, variance: (a * (1 - a) + (bad - 1) * (q1 - a * a) + (good - 1) * (q2 - a * a)) / (good * bad) };
  }

  function predict(model, table) {
    const n = Object.values(table)[0].length, out = Array(n).fill(model.intercept);
    for (const [name, w] of Object.entries(model.weights)) {
      const split = name.lastIndexOf("_");
      if (table[name]) table[name].forEach((v, i) => { out[i] += w * (v ?? 0); });
      else table[name.slice(0, split)].forEach((v, i) => { if (v === name.slice(split + 1)) out[i] += w; });
    }
    return out;
  }

  return { strengths, rowWeights, newChances, zscores, generate, psi, auc, predict, mean, sigmoid };
})();
if (typeof module !== "undefined") module.exports = Drift;

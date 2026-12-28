// The sums behind the page, from counts of people per score level. fairness/metrics.py does the same in Python.
globalThis.Fair = (() => {
  const Z = 1.959964, sum = a => a.reduce((x, y) => x + y, 0);
  const wilson = (k, n) => {
    const p = k / n, z2 = Z * Z, d = 1 + z2 / n, mid = (p + z2 / (2 * n)) / d;
    const half = Z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / d;
    return [mid - half, mid + half];
  };
  const compare = (ka, na, kb, nb) => {
    if (!na || !nb) return null;
    const a = ka / na, b = kb / nb, [la, ua] = wilson(ka, na), [lb, ub] = wilson(kb, nb), gap = a - b;
    return {ka, na, kb, nb, a, b, gap, low: gap - Math.hypot(a - la, ub - b), high: gap + Math.hypot(ua - a, b - lb)};
  };
  // g = [counts with outcome 0, counts with outcome 1]; a person is flagged when level >= cut
  const counts = (g, cut) => ({tp: sum(g[1].slice(cut)), fp: sum(g[0].slice(cut)), fn: sum(g[1].slice(0, cut)), tn: sum(g[0].slice(0, cut))});
  const sameScore = (A, B, band) => {
    const rows = [];
    for (let i = 0; i < A[0].length; i += band) {
      const s = h => sum(h.slice(i, i + band)), ka = s(A[1]), kb = s(B[1]), na = ka + s(A[0]), nb = kb + s(B[0]);
      if (na >= 5 && nb >= 5) rows.push([ka, na, kb, nb]);
    }
    const total = sum(rows.map(r => r[1] + r[3]));
    if (!total) return null;
    let a = 0, b = 0, v = 0;
    for (const [ka, na, kb, nb] of rows) {
      const w = (na + nb) / total, sa = (ka + 1) / (na + 2), sb = (kb + 1) / (nb + 2);
      a += w * ka / na; b += w * kb / nb; v += w * w * (sa * (1 - sa) / na + sb * (1 - sb) / nb);
    }
    const e = Z * Math.sqrt(v);
    return {a, b, gap: a - b, low: a - b - e, high: a - b + e};
  };
  const clear = m => !!m && (m.clear ?? (m.low > 0 || m.high < 0));
  function metrics(A, ca, B, cb, band) {
    const x = counts(A, ca), y = counts(B, cb), all = c => c.tp + c.fp + c.fn + c.tn;
    const m = {
      flagged: compare(x.tp + x.fp, all(x), y.tp + y.fp, all(y)),
      caught: compare(x.tp, x.tp + x.fn, y.tp, y.tp + y.fn),
      wrongly_flagged: compare(x.fp, x.fp + x.tn, y.fp, y.fp + y.tn),
      flag_right: compare(x.tp, x.tp + x.fp, y.tp, y.tp + y.fp),
      pass_wrong: compare(x.fn, x.fn + x.tn, y.fn, y.fn + y.tn),
      accuracy: compare(x.tp + x.tn, all(x), y.tp + y.tn, all(y)),
      same_score: sameScore(A, B, band)
    };
    const c = m.caught, f = m.wrongly_flagged;
    m.odds = c && f ? {gap: Math.abs(c.gap) >= Math.abs(f.gap) ? c.gap : f.gap, clear: clear(c) || clear(f)} : null;
    return m;
  }
  const share = (A, ca, B, cb) => {
    const x = counts(A, ca), y = counts(B, cb);
    return (x.tp + x.fp + y.tp + y.fp) / (sum(A[0]) + sum(A[1]) + sum(B[0]) + sum(B[1]));
  };
  // Enough people on both sides of the cutoff for the rates to mean something.
  const usable = (g, cut) => {const c = counts(g, cut); return c.tp + c.fp >= 20 && c.fn + c.tn >= 20;};
  // The pair of cutoffs with the smallest gap in one metric, flagging about as many people in total as `base` does.
  function equalize(key, A, B, levels, band, base, slack = .05) {
    const want = share(A, base, B, base);
    let best = null;
    for (let i = 1; i < levels; i++) for (let j = 1; j < levels; j++) {
      if (!usable(A, i) || !usable(B, j)) continue;
      const off = Math.abs(share(A, i, B, j) - want);
      if (off > slack) continue;
      const m = metrics(A, i, B, j, band)[key];
      if (!m) continue;
      const cost = Math.abs(m.gap) + off / 1000;
      if (!best || cost < best.cost) best = {a: i, b: j, cost};
    }
    return best;
  }
  return {metrics, equalize, share, counts, clear, sum};
})();

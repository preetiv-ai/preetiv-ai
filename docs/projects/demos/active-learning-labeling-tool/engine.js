// The labeling engine: text features, a small classifier, card picking and checks.
// Plain script, so it runs from a double-clicked page, on GitHub Pages and in Node.
(function (root) {
  "use strict";

  // ---------- text to numbers ----------
  function terms(text) {
    const words = text.toLowerCase().replace(/\d/g, "0").match(/[\p{L}\p{M}\p{N}']+|[£$€!?]/gu) || [];
    const out = [];
    words.forEach((w, i) => {
      out.push(w);
      if (i) out.push(words[i - 1] + " " + w);
      if (w.length > 4) for (let j = 0; j + 4 <= w.length; j++) out.push("#" + w.slice(j, j + 4));
    });
    return out;
  }

  // One unit-length sparse vector per text, weighted by how rare each term is in the pile.
  function vectorize(texts) {
    const counts = texts.map((t) => {
      const m = new Map();
      for (const x of terms(t)) m.set(x, (m.get(x) || 0) + 1);
      return m;
    });
    const df = new Map();
    for (const m of counts) for (const k of m.keys()) df.set(k, (df.get(k) || 0) + 1);
    const ids = new Map(), idf = [], names = [];
    for (const [k, n] of df) if (n > 1) {
      ids.set(k, idf.length); names.push(k); idf.push(Math.log((1 + texts.length) / (1 + n)) + 1);
    }
    const vecs = counts.map((m) => {
      const at = [], val = [];
      let norm = 0;
      for (const [k, c] of m) {
        const id = ids.get(k);
        if (id === undefined) continue;
        const v = (1 + Math.log(c)) * idf[id];
        at.push(id); val.push(v); norm += v * v;
      }
      norm = Math.sqrt(norm) || 1;
      return { at: Int32Array.from(at), val: Float32Array.from(val, (v) => v / norm) };
    });
    return { vecs, size: idf.length, names };
  }

  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(n, seed) {
    const a = Array.from({ length: n }, (_, i) => i), rnd = seeded(seed);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- classifier: multinomial logistic regression, trained with Adagrad ----------
  const EPOCHS = 25, RATE = 0.5, SHRINK = 1e-4;

  function softmax(s) {
    let max = -Infinity, sum = 0;
    for (const x of s) if (x > max) max = x;
    for (let c = 0; c < s.length; c++) sum += s[c] = Math.exp(s[c] - max);
    for (let c = 0; c < s.length; c++) s[c] /= sum;
    return s;
  }
  function predict(model, vec) {
    const { w, b, k } = model, s = Float64Array.from(b);
    for (let j = 0; j < vec.at.length; j++) {
      const o = vec.at[j] * k, v = vec.val[j];
      for (let c = 0; c < k; c++) s[c] += w[o + c] * v;
    }
    return softmax(s);
  }
  // rows: [[item, label], ...]. Always starts from zero, so the same labels give the same model.
  function train(space, rows, k) {
    const w = new Float32Array(space.size * k), g = new Float32Array(space.size * k).fill(1e-2);
    const b = new Float64Array(k), gb = new Float64Array(k).fill(1);
    const model = { w, b, k };
    for (let e = 0; e < EPOCHS; e++) for (const r of shuffled(rows.length, e + 1)) {
      const [i, y] = rows[r], vec = space.vecs[i], p = predict(model, vec);
      for (let c = 0; c < k; c++) {
        const d = p[c] - (c === y ? 1 : 0);
        gb[c] += d * d; b[c] -= 0.1 * d / Math.sqrt(gb[c]);
        for (let j = 0; j < vec.at.length; j++) {
          const o = vec.at[j] * k + c, x = d * vec.val[j] + SHRINK * w[o];
          g[o] += x * x; w[o] -= RATE * x / Math.sqrt(g[o]);
        }
      }
    }
    return model;
  }
  function top2(p) {
    let a = 0, b = -1;
    for (let c = 1; c < p.length; c++) if (p[c] > p[a]) { b = a; a = c; } else if (b < 0 || p[c] > p[b]) b = c;
    return { label: a, sure: p[a], margin: b < 0 ? 1 : p[a] - p[b] };
  }

  // Predictions for labeled items from models that did not see them. With `want` (a Set of items),
  // only those are left out, a tenth at a time, and every other label is always learned from. That
  // matters: leaving out a fifth of everything makes the model look clearly worse than it is.
  function heldOut(space, rows, k, want) {
    const asked = [], out = new Map();
    rows.forEach(([i], n) => { if (!want || want.has(i)) asked.push(n); });
    const folds = Math.min(want ? 10 : 5, asked.length), place = shuffled(asked.length, 99);
    for (let f = 0; f < folds; f++) {
      const away = new Set(asked.filter((_, n) => place[n] % folds === f));
      const m = train(space, rows.filter((_, n) => !away.has(n)), k);
      for (const n of away) out.set(rows[n][0], predict(m, space.vecs[rows[n][0]]));
    }
    return out;
  }

  // ---------- which card next ----------
  const SEED_CARDS = 10, CHECK_EVERY = 5;

  // A random fifth of the pile (up to 300) is set aside for check cards. The picker never
  // takes from it, so check cards stay a fair sample of the whole pile.
  function plan(n, seed) {
    const order = shuffled(n, seed), size = Math.min(300, Math.ceil(n / 5));
    return { checks: order.slice(0, size), rest: order.slice(size), checkSet: new Set(order.slice(0, size)) };
  }
  // done: Set of items labeled or skipped. shown: number of cards answered so far.
  // read: Set of items a person has read, when that differs from done. Items approved in bulk are
  // done but unread, and still come up as check cards. Without that, only unsure ones would be left.
  // Returns { item, kind } where kind is "check", "start" or "pick", or null when the pile is empty.
  function next(space, pl, model, done, shown, strategy, read) {
    const check = pl.checks.find((i) => !(read || done).has(i));
    if (check !== undefined && shown % CHECK_EVERY === CHECK_EVERY - 1) return { item: check, kind: "check" };
    if (!model || shown < SEED_CARDS || strategy === "random") {
      const i = pl.rest.find((x) => !done.has(x));
      if (i !== undefined) return { item: i, kind: "start" };
    } else {
      let best = null, low = Infinity;
      for (const i of pl.rest) if (!done.has(i)) {
        const m = top2(predict(model, space.vecs[i])).margin;
        if (m < low) { low = m; best = i; }
      }
      if (best !== null) return { item: best, kind: "pick" };
    }
    const last = pl.checks.find((i) => !done.has(i));
    return last === undefined ? null : { item: last, kind: "check" };
  }

  // 95% Wilson range for "right out of n".
  function range(right, n) {
    if (!n) return [0, 1];
    const z = 1.96, p = right / n, d = 1 + z * z / n;
    const mid = (p + z * z / (2 * n)) / d, half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return [Math.max(0, mid - half), Math.min(1, mid + half)];
  }

  // The words that pushed a text towards a label, strongest first.
  function why(space, model, vec, label, limit) {
    const parts = [];
    for (let j = 0; j < vec.at.length; j++) {
      const name = space.names[vec.at[j]];
      if (name[0] === "#") continue;
      const o = vec.at[j] * model.k;
      let mean = 0;
      for (let c = 0; c < model.k; c++) mean += model.w[o + c] / model.k;
      parts.push([name, (model.w[o + label] - mean) * vec.val[j]]);
    }
    return parts.filter((p) => p[1] > 0.02).sort((a, b) => b[1] - a[1]).slice(0, limit).map((p) => p[0]);
  }

  const api = { terms, vectorize, shuffled, seeded, train, predict, top2, heldOut, plan, next, range, why, SEED_CARDS, CHECK_EVERY };
  if (typeof module !== "undefined") module.exports = api; else root.Engine = api;
})(typeof self !== "undefined" ? self : this);

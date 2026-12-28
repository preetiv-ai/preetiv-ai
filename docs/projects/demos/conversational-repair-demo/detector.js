// The same reader as repair/detector.py. tests/ checks that both agree.
(function (root) {
  const LABELS = ["ok", "lost", "unhappy"];
  const DULL = new Set("a an the is are was be it its this that to of in on and or i you my your me we with for do does if as at".split(" "));
  const words = s => s.toLowerCase().replace(/\u2019/g, "'").match(/[a-z']+|[0-9]+|[?!.]+/g) || [];
  function overlap(a, b) {
    a = new Set(words(a)); b = new Set(words(b));
    let both = 0; for (const w of a) if (b.has(w)) both++;
    return both / Math.max(1, a.size + b.size - both);
  }
  class Detector {
    constructor(m) { Object.assign(this, m); this.terms = new Map(Object.entries(m.terms)); }
    read(text, previous = "") {
      const w = words(text), counts = new Map();
      for (let n = 1; n < 4; n++) for (let i = 0; i + n <= w.length; i++) {
        const t = w.slice(i, i + n).join(" ");
        if (this.terms.has(t)) counts.set(t, (counts.get(t) || 0) + 1);
      }
      const vec = [...counts].map(([t, c]) => [t, (1 + Math.log(c)) * this.terms.get(t)[0]]);
      const norm = Math.hypot(...vec.map(v => v[1])) || 1;
      const z = [...this.bias];
      const because = vec.map(([t, v]) => {
        const part = [1, 2, 3].map(k => v / norm * this.terms.get(t)[k]);
        part.forEach((p, k) => z[k] += p);
        return [t, part];
      });
      const shouting = [...text].length > 6 && text === text.toUpperCase() && text !== text.toLowerCase();
      const extra = [overlap(text, previous), Math.log1p([...text].length) / 6, +shouting];
      extra.forEach((x, i) => this.extra[i].forEach((r, k) => z[k] += x * r));
      const top = Math.max(...z), e = z.map(v => Math.exp(v - top)), sum = e[0] + e[1] + e[2];
      const p = e.map(v => v / sum), trouble = 1 - p[0];
      const k = trouble >= this.threshold ? (p[2] > p[1] ? 2 : 1) : 0;
      const why = [], inside = (a, b) => (" " + b + " ").includes(" " + a + " ");
      if (k) for (const [t, q] of because.sort((a, b) => (a[1][0] - a[1][k]) - (b[1][0] - b[1][k]))) {
        if (q[k] - q[0] <= .15 || why.length === 2) break;
        if (t.split(" ").every(w => DULL.has(w))) continue;
        if (!why.some(w => inside(t, w) || inside(w, t))) why.push(t);
      }
      return { label: LABELS[k], trouble, p: { ok: p[0], lost: p[1], unhappy: p[2] }, why };
    }
  }
  root.Repair = Object.assign(root.Repair || {}, { Detector, overlap, words });
})(typeof window === "undefined" ? globalThis : window);

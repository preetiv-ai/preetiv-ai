// Group transcript lines by voice. Each line gets a voiceprint (a vector from a
// speaker recognition model). Lines whose vectors point the same way are taken
// to be the same person. The groups have no names: a person adds those.

const unit = (v) => { const n = Math.hypot(...v) || 1; return Array.from(v, (x) => x / n); };
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

// prints: one vector per line, or null when the line was too short to measure.
// seconds: how long each line is. Returns a group number (or null) per line,
// numbered in the order people first speak.
export function groupVoices(prints, seconds, { threshold = 0.35, people = null, solid = 1.5 } = {}) {
  const v = prints.map((p) => p && unit(p));
  let base = v.flatMap((p, i) => (p && seconds[i] >= solid ? [i] : []));
  if (!base.length) base = v.flatMap((p, i) => (p ? [i] : []));
  if (!base.length) return v.map(() => null);

  // Average-link clustering: keep merging the two most alike groups. `sum`
  // holds the summed similarity between groups, so a merge is one addition.
  const groups = base.map((i) => [i]);
  const sum = base.map((i) => base.map((j) => dot(v[i], v[j])));
  while (groups.length > (people ?? 1)) {
    let best = -Infinity, a = 0, b = 0;
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
      const alike = sum[i][j] / (groups[i].length * groups[j].length);
      if (alike > best) { best = alike; a = i; b = j; }
    }
    if (!people && best < threshold) break;
    groups[a].push(...groups[b]);
    for (let k = 0; k < groups.length; k++) { sum[a][k] += sum[b][k]; sum[k][a] = sum[a][k]; }
    groups.splice(b, 1); sum.splice(b, 1); for (const row of sum) row.splice(b, 1);
  }

  // Short lines are unreliable, so they join the closest group and never start one.
  const middle = groups.map((g) => unit(v[g[0]].map((_, d) => g.reduce((s, i) => s + v[i][d], 0))));
  const label = v.map((p, i) => {
    if (!p) return null;
    const own = groups.findIndex((g) => g.includes(i));
    return own >= 0 ? own : middle.reduce((best, m, k) => (dot(p, m) > dot(p, middle[best]) ? k : best), 0);
  });
  const order = [...new Set(label.filter((x) => x !== null))];
  return label.map((x) => (x === null ? null : order.indexOf(x)));
}

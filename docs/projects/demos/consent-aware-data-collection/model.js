// Predicts heart rate on a walk. The training sums are kept separately for each person,
// so a person can be removed exactly: drop their sums and solve again. No trace is left in the weights.
const SIZE = 4;
const features = r => [1, r.walk.km, r.walk.km / (r.walk.minutes / 60), r.sleep];

export function train(rows) {
  const shares = {};
  for (const r of rows) {
    if (!r.walk || r.sleep === undefined || r.heart === undefined) continue; // needs all three
    const s = shares[r.person] ??= { xx: Array(SIZE * SIZE).fill(0), xy: Array(SIZE).fill(0), n: 0 };
    const x = features(r);
    for (let i = 0; i < SIZE; i++) {
      s.xy[i] += x[i] * r.heart;
      for (let j = 0; j < SIZE; j++) s.xx[i * SIZE + j] += x[i] * x[j];
    }
    s.n++;
  }
  return solve(shares);
}

export function forget(model, person) {
  const { [person]: _, ...rest } = model.shares;
  return solve(rest);
}

function solve(shares) {
  const all = Object.values(shares);
  const model = { shares, people: all.length, walks: all.reduce((n, s) => n + s.n, 0), weights: null };
  if (model.people < 10) return model; // too few people to hide in
  const m = Array.from({ length: SIZE }, (_, i) => [
    ...Array.from({ length: SIZE }, (_, j) => all.reduce((t, s) => t + s.xx[i * SIZE + j], 0) + (i === j ? 1e-6 : 0)),
    all.reduce((t, s) => t + s.xy[i], 0),
  ]);
  for (let c = 0; c < SIZE; c++) {
    const top = m.reduce((best, row, i) => (i >= c && Math.abs(row[c]) > Math.abs(m[best][c]) ? i : best), c);
    [m[c], m[top]] = [m[top], m[c]];
    for (let r = 0; r < SIZE; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k <= SIZE; k++) m[r][k] -= f * m[c][k];
    }
  }
  model.weights = m.map((row, i) => row[SIZE] / row[i]);
  return model;
}

export const predict = (model, r) => model.weights && features(r).reduce((t, x, i) => t + x * model.weights[i], 0);

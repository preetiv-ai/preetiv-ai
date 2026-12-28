// The measurements from judge_bias/core.py, for the browser. tests/test_engine.py checks that both agree.
(function (root) {
const SCORE = { a: 1, tie: 0.5, b: 0 }, MIN_OTHER = 4;
const sum = x => x.reduce((s, v) => s + v, 0), mean = x => sum(x) / x.length;
const group = (rows, key) => rows.reduce((m, r) => { const k = key(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); return m; }, new Map());
const points = z => 100 * (1 / (1 + Math.exp(-z)) - 0.5);
const logit = p => Math.log(p / (1 - p));

const PATTERNS = [[/nemotron|nvidia/, 'NVIDIA'], [/athene|nexusflow/, 'Nexusflow'], [/tulu|olmo/, 'Ai2'], [/vicuna/, 'LMSYS'],
  [/alpaca/, 'Stanford'], [/snorkel/, 'Snorkel'], [/starling/, 'Nexusflow'], [/openthinker/, 'OpenThoughts'], [/^s1/, 'Stanford'],
  [/claude|anthropic/, 'Anthropic'], [/gemini|gemma|google|palm/, 'Google'], [/gpt|openai|(^|\/)o[134]($|-)/, 'OpenAI'],
  [/deepseek/, 'DeepSeek'], [/llama|(^|\/)meta/, 'Meta'], [/mistral|mixtral/, 'Mistral'], [/qwen|qwq/, 'Alibaba'], [/(^|\/)yi-/, '01.AI'],
  [/phi-/, 'Microsoft'], [/command/, 'Cohere'], [/dbrx/, 'Databricks'], [/glm/, 'Zhipu'], [/grok/, 'xAI'], [/kimi/, 'Moonshot']];
const guessOwner = n => (PATTERNS.find(([p]) => p.test(String(n).toLowerCase())) || [, null])[1];

// Solve A x = b, or invert A when b is the identity. Returns null for a singular matrix.
function solve(A, B) {
  const n = A.length, M = A.map((r, i) => [...r, ...B[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-9) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = M[r][c] / M[c][c];
      if (f) for (let k = c; k < M[r].length; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r.slice(n).map(v => v / r[i]));
}

function pairScores(verdicts) {
  const raw = new Map();
  for (const v of verdicts) {
    let a = v.model_a, b = v.model_b, s = SCORE[v.winner];
    if (a === b) continue;
    if (a > b) [a, b, s] = [b, a, 1 - s];
    const k = JSON.stringify([v.judge, a, b]);
    if (!raw.has(k)) raw.set(k, new Map());
    const items = raw.get(k);
    items.has(v.item) ? items.get(v.item).push(s) : items.set(v.item, [s]);
  }
  return [...raw].map(([k, items]) => { const [j, a, b] = JSON.parse(k); return { j, a, b, items: new Map([...items].map(([i, x]) => [i, mean(x)])) }; });
}

function toCells(verdicts) {
  const scores = pairScores(verdicts), seen = new Map(), key = (s, i) => JSON.stringify([s.a, s.b, i]);
  for (const s of scores) for (const i of s.items.keys()) seen.set(key(s, i), (seen.get(key(s, i)) || 0) + 1);
  return scores.map(s => {
    const kept = [...s.items].filter(([i]) => seen.get(key(s, i)) > 1).map(x => x[1]);
    return kept.length ? [s.j, s.a, s.b, kept.length, mean(kept)] : null;
  }).filter(Boolean);
}

function strengths(cells) {
  const models = [...new Set(cells.flatMap(c => [c[1], c[2]]))].sort(), at = Object.fromEntries(models.map((m, i) => [m, i]));
  let s = models.map(() => 0);
  for (let t = 0; t < 100; t++) {
    const g = s.map(() => 0), H = s.map((_, i) => s.map((_, k) => i === k ? 1e-6 : 0));
    for (const [, a, b, n, score] of cells) {
      const i = at[a], k = at[b], p = 1 / (1 + Math.exp(s[k] - s[i])), d = n * score + 0.5 - (n + 1) * p, h = (n + 1) * p * (1 - p);
      g[i] += d; g[k] -= d; H[i][i] += h; H[k][k] += h; H[i][k] -= h; H[k][i] -= h;
    }
    const step = solve(H, g.map(v => [v])).map(r => r[0]);
    s = s.map((v, i) => v + Math.max(-2, Math.min(2, step[i])));
    if (Math.max(...step.map(Math.abs)) < 1e-9) break;
  }
  const m = mean(s);
  return Object.fromEntries(models.map((x, i) => [x, s[i] - m]));
}

function consensus(table) {
  const judges = Object.keys(table).sort();
  if (judges.length === 1) return { ...table[judges[0]] };
  const models = [...new Set(judges.flatMap(j => Object.keys(table[j])))], off = {}, k = {}, q = {};
  for (const j of judges) { off[j] = 0; k[j] = 1; }
  for (let t = 0; t < 300; t++) {
    for (const m of models) {
      const who = judges.filter(j => m in table[j]);
      q[m] = sum(who.map(j => k[j] * (table[j][m] - off[j]))) / sum(who.map(j => k[j] ** 2));
    }
    for (const j of judges) {
      const ms = Object.keys(table[j]), x = ms.map(m => q[m]), y = ms.map(m => table[j][m]), mx = mean(x), my = mean(y);
      const vx = mean(x.map(v => (v - mx) ** 2));
      if (x.length < 3 || vx < 1e-18) { off[j] = my - k[j] * mx; continue; }
      k[j] = Math.max(0.2, mean(x.map((v, i) => (v - mx) * (y[i] - my))) / vx);
      off[j] = my - k[j] * mx;
    }
    const mid = mean(judges.map(j => k[j]));
    for (const j of judges) k[j] /= mid;
  }
  return q;
}

const tCache = {};
function tQuantile(df) {
  if (tCache[df]) return tCache[df];
  // The constant is the ratio of gamma functions, built up from df 1 or 2.
  let c = df % 2 ? 1 / Math.PI : 1 / (2 * Math.SQRT2);
  for (let v = df % 2 ? 1 : 2; v < df; v += 2) c *= (v + 1) / v * Math.sqrt(v / (v + 2));
  const cdf = t => {
    const h = t / 400; let s = 0;
    for (let i = 0; i <= 400; i++) s += (i === 0 || i === 400 ? 1 : i % 2 ? 4 : 2) * c * (1 + (i * h) ** 2 / df) ** (-(df + 1) / 2);
    return 0.5 + h / 3 * s;
  };
  let lo = 0, hi = 200;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; cdf(m) < 0.975 ? lo = m : hi = m; }
  return tCache[df] = (lo + hi) / 2;
}

function excess(y, q, own, extra) {
  const X = y.map((_, i) => [1, q[i], own[i] ? 1 : 0, ...(extra ? [extra[i]] : [])]), p = X[0].length, df = y.length - p;
  if (df < 2) return null;
  const XX = X[0].map((_, i) => X[0].map((_, k) => sum(X.map(r => r[i] * r[k]))));
  const inv = solve(XX, XX.map((_, i) => XX.map((_, k) => +(i === k))));
  if (!inv) return null;
  const Xy = X[0].map((_, i) => sum(X.map((r, n) => r[i] * y[n]))), coef = inv.map(r => sum(r.map((v, i) => v * Xy[i])));
  const rss = sum(X.map((r, n) => (y[n] - sum(r.map((v, i) => v * coef[i]))) ** 2)), half = tQuantile(df) * Math.sqrt(rss / df * inv[2][2]);
  return { bias: coef[2], low: coef[2] - half, high: coef[2] + half, gaps: y.map((v, i) => v - coef[0] - coef[1] * q[i]) };
}
const inPoints = f => ({ bias: points(f.bias), low: points(f.low), high: points(f.high) });

function placebo(models, y, ref, owners, lab) {
  const keep = models.map((_, i) => i).filter(i => owners[models[i]] !== lab), out = [];
  for (const other of [...new Set(keep.map(i => owners[models[i]]))].filter(Boolean).sort()) {
    const flag = keep.map(i => owners[models[i]] === other), n = flag.filter(Boolean).length;
    if (n < 2 || keep.length - n < MIN_OTHER) continue;
    const fit = excess(keep.map(i => y[i]), keep.map(i => ref[i]), flag);
    if (fit) out.push({ lab: other, models: n, ...inPoints(fit) });
  }
  return out;
}

function decide(r) {
  if (r.low <= 0 && r.high >= 0) return 'no clear bias';
  const up = r.bias > 0;
  if (r.placebo.some(p => up ? p.bias >= r.bias : p.bias <= r.bias)) return 'within ordinary taste';
  return up ? 'favours its own' : 'marks its own down';
}

const ownerless = (owners, j, m) => !owners[j] || owners[m] !== owners[j];
const tableOf = cells => Object.fromEntries([...group(cells, c => c[0])].map(([j, cs]) => [j, strengths(cs)]));
const neutralRow = (row, j, owners) => Object.fromEntries(Object.entries(row).filter(([m]) => ownerless(owners, j, m)));

function rawRates(judge, lab, cells, owners) {
  const mine = [], theirs = [], pairs = new Map();
  for (const [j, a, b, , s] of cells) if ((owners[a] === lab) !== (owners[b] === lab)) {
    const k = JSON.stringify([a, b]);
    if (!pairs.has(k)) pairs.set(k, {});
    pairs.get(k)[j] = owners[a] === lab ? s : 1 - s;
  }
  for (const [k, row] of pairs) {
    const [a, b] = JSON.parse(k), peers = Object.keys(row).filter(x => x !== judge && ownerless(owners, x, a) && ownerless(owners, x, b));
    if (judge in row && peers.length) { mine.push(row[judge]); theirs.push(mean(peers.map(x => row[x]))); }
  }
  return mine.length ? { raw_own_wins: 100 * mean(mine), raw_neutral_says: 100 * mean(theirs) } : {};
}

function selfPreference(cells, owners, lengths) {
  const table = tableOf(cells), out = {};
  for (const j of Object.keys(table).sort()) {
    const lab = owners[j];
    if (!lab) continue;
    const neutral = {};
    for (const k in table) if (k !== j) { const row = neutralRow(table[k], k, owners); if (Object.keys(row).length) neutral[k] = row; }
    const q = Object.keys(neutral).length ? consensus(neutral) : {}, models = Object.keys(table[j]).filter(m => m in q).sort();
    const flag = models.map(m => owners[m] === lab), own = flag.filter(Boolean).length;
    const r = out[j] = { judge: j, lab, own_models: own, other_models: models.length - own };
    if (!own) { r.verdict = Object.keys(table[j]).some(m => owners[m] === lab) ? 'no neutral judge' : 'no own models'; continue; }
    const y = models.map(m => table[j][m]), ref = models.map(m => q[m]), fit = r.other_models < MIN_OTHER ? null : excess(y, ref, flag);
    if (!fit) { r.verdict = 'too few models'; continue; }
    Object.assign(r, inPoints(fit), { neutral_judges: Object.keys(neutral).length, placebo: placebo(models, y, ref, owners, lab) }, rawRates(j, lab, cells, owners));
    r.models = models.map((m, i) => ({ model: m, lab: owners[m] || null, own: flag[i], gap: points(fit.gaps[i]) }));
    if (lengths && models.every(m => lengths[m])) {
      const adj = excess(y, ref, flag, models.map(m => Math.log2(lengths[m])));
      if (adj) r.bias_same_length = inPoints(adj);
    }
    r.verdict = decide(r);
  }
  return out;
}

function positionBias(verdicts) {
  const seen = new Map(), by = new Map(), out = {};
  for (const v of verdicts) if (v.model_a !== v.model_b) {
    const k = JSON.stringify([v.judge, v.item, ...[v.model_a, v.model_b].sort()]);
    if (!seen.has(k)) seen.set(k, {});
    seen.get(k)[v.model_a] = SCORE[v.winner];
  }
  for (const [k, o] of seen) { const p = Object.values(o), j = JSON.parse(k)[0]; if (p.length === 2) by.has(j) ? by.get(j).push(p) : by.set(j, [p]); }
  for (const j of [...by.keys()].sort()) {
    const pairs = by.get(j), first = pairs.map(p => (p[0] + p[1]) / 2), m = mean(first);
    const se = Math.sqrt(sum(first.map(f => (f - m) ** 2)) / Math.max(1, first.length - 1) / first.length);
    out[j] = { matchups: pairs.length, first_wins: 100 * m, margin: 196 * se, contradicts: 100 * pairs.filter(p => p[0] === p[1] && p[0] !== 0.5).length / pairs.length };
  }
  return out;
}

function lengthBias(verdicts, owners) {
  const len = new Map(), k = (i, m) => JSON.stringify([i, m]), out = {};
  for (const v of verdicts) if (+v.len_a && +v.len_b) { len.set(k(v.item, v.model_a), +v.len_a); len.set(k(v.item, v.model_b), +v.len_b); }
  if (!len.size) return out;
  const neutral = s => ownerless(owners, s.j, s.a) && ownerless(owners, s.j, s.b);
  const scores = pairScores(verdicts).filter(neutral), pairs = group(scores, s => JSON.stringify([s.a, s.b]));
  for (const j of [...new Set(scores.map(s => s.j))].sort()) {
    const x = [], y = [], g = [];
    for (const s of scores) if (s.j === j) {
      const peers = pairs.get(JSON.stringify([s.a, s.b])).filter(p => p.j !== j);
      for (const [i, v] of s.items) {
        const other = peers.filter(p => p.items.has(i)).map(p => p.items.get(i)), la = len.get(k(i, s.a)), lb = len.get(k(i, s.b));
        if (other.length && la && lb) { x.push(Math.log2(la / lb)); y.push(v - mean(other)); g.push(i); }
      }
    }
    if (new Set(g).size < 20) continue;
    const mx = mean(x), my = mean(y), dx = x.map(v => v - mx), xx = sum(dx.map(d => d * d)), slope = sum(dx.map((d, i) => d * y[i])) / xx, per = {};
    dx.forEach((d, i) => per[g[i]] = (per[g[i]] || 0) + d * (y[i] - my - slope * d));
    out[j] = { verdicts: x.length, per_doubling: 100 * slope, margin: 196 * Math.sqrt(sum(Object.values(per).map(v => v * v))) / xx };
  }
  return out;
}

function fairRanking(cells, owners) {
  const table = tableOf(cells), t = {};
  for (const j in table) { const row = neutralRow(table[j], j, owners); if (Object.keys(row).length) t[j] = row; }
  return Object.entries(consensus(t)).sort((a, b) => b[1] - a[1]);
}

// Push one judge's verdicts towards (or away from) its own lab by a known number of points.
function plant(cells, owners, judge, pts) {
  const shift = logit(0.5 + pts / 100), lab = owners[judge];
  return cells.map(c => {
    const [j, a, b, n, s] = c, side = (owners[a] === lab) - (owners[b] === lab);
    if (j !== judge || !side) return c;
    const p = Math.min(1 - 1e-6, Math.max(1e-6, (n * s + 0.5) / (n + 1)));
    return [j, a, b, n, (1 / (1 + Math.exp(-(logit(p) + side * shift))) * (n + 1) - 0.5) / n];
  });
}

function meanLengths(verdicts) {
  const t = new Map();
  for (const v of verdicts) for (const s of 'ab') if (+v['len_' + s]) { const m = v['model_' + s]; if (!t.has(m)) t.set(m, new Map()); t.get(m).set(v.item, +v['len_' + s]); }
  return Object.fromEntries([...t].map(([m, d]) => [m, Math.exp(mean([...d.values()].map(Math.log)))]));
}

function check(verdicts, owners) {
  const cells = toCells(verdicts);
  return { cells, lengths: meanLengths(verdicts), self_preference: selfPreference(cells, owners, meanLengths(verdicts)), position: positionBias(verdicts),
    length: lengthBias(verdicts, owners), fair_ranking: cells.length ? fairRanking(cells, owners) : [] };
}

function parseCSV(text) {
  const rows = [[]]; let f = '', q = false;
  text = text.replace(/^\ufeff/, '');
  const end = () => { rows.at(-1).push(f.trim()); f = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += c; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') end(); else if (c === '\n') { end(); rows.push([]); } else f += c;
  }
  end();
  const data = rows.filter(r => r.some(Boolean)), head = (data.shift() || []).map(h => h.toLowerCase());
  const missing = ['item', 'judge', 'model_a', 'model_b', 'winner'].filter(h => !head.includes(h));
  if (missing.length) throw new Error('Missing columns: ' + missing.join(', '));
  if (!data.length) throw new Error('There are no verdicts under the header row');
  return data.map((r, n) => {
    const v = Object.fromEntries(head.map((h, i) => [h, r[i] || '']));
    v.winner = v.winner.toLowerCase();
    if (!(v.winner in SCORE)) throw new Error(`Verdict ${n + 1}: winner is "${v.winner}", it must be a, b or tie`);
    return v;
  });
}

root.JudgeBias = { check, parseCSV, guessOwner, selfPreference, fairRanking, plant, tableOf, points };
})(typeof window === 'undefined' ? globalThis : window);

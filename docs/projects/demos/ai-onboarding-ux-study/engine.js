// Assignment, scoring, statistics and the results file. No page code in here.
import { FLOWS, QUIZ, TASK, RATINGS, VERSION } from './content.js';

export const ARMS = Object.keys(FLOWS);
export const MAX_ID = 999;

export function rng(seed) {
  let a = 2166136261;
  for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Every four participant numbers in a row hold two of each flow, in random order.
// The same number and study code always give the same flow, on any device.
export function assign(id, code) {
  if (!Number.isInteger(id) || id < 1 || id > MAX_ID) throw new RangeError(`Participant number must be 1 to ${MAX_ID}`);
  const block = Math.floor((id - 1) / 4);
  return shuffle([ARMS[0], ARMS[0], ARMS[1], ARMS[1]], rng(`${code}|${block}`))[(id - 1) % 4];
}

export const optionOrder = (id, code, question) => shuffle([0, 1, 2], rng(`${code}|${id}|${question}`));

// answers: question id -> option index as listed in QUIZ (0 is right), or -1 for "Not sure".
export const quizScore = (r) => QUIZ.filter((q) => r.answers[q.id] === 0).length;
// checks: item id -> true if the person kept it.
export const taskScore = (r) => TASK.items.filter((i) => r.checks[i.id] === i.ok).length;
export const caught = (r) => TASK.items.filter((i) => !i.ok && r.checks[i.id] === false).length;

export const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
export const variance = (x) => { const m = mean(x); return x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1); };
export const median = (x) => { const s = [...x].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

function logGamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953];
  let y = x, s = 1.000000000190015;
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  for (const k of c) s += k / ++y;
  return -t + Math.log((2.5066282746310005 * s) / x);
}
function betaFraction(x, a, b) {
  const tiny = 1e-300;
  let c = 1, d = 1 / Math.max(tiny, 1 - ((a + b) * x) / (a + 1)), h = d;
  for (let m = 1; m < 300; m++) {
    for (const k of [(m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m)), (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1))]) {
      d = 1 + k * d; d = 1 / (Math.abs(d) < tiny ? tiny : d);
      c = 1 + k / c; if (Math.abs(c) < tiny) c = tiny;
      h *= d * c;
    }
    if (Math.abs(d * c - 1) < 1e-14) break;
  }
  return h;
}
function betaInc(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const f = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (f * betaFraction(x, a, b)) / a : 1 - (f * betaFraction(1 - x, b, a)) / b;
}
export const tTwoSided = (t, df) => betaInc(df / (df + t * t), df / 2, 0.5);
export function tCritical(df, alpha = 0.05) {
  let lo = 0, hi = 1000;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (tTwoSided(m, df) > alpha) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// Difference b minus a, with Welch's 95% interval and p-value (does not assume equal spread).
export function compare(a, b) {
  if (a.length < 2 || b.length < 2) return null;
  const diff = mean(b) - mean(a), va = variance(a) / a.length, vb = variance(b) / b.length, se = Math.sqrt(va + vb);
  if (se === 0) return { diff, low: null, high: null, p: null };
  const df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1));
  const half = tCritical(df) * se;
  return { diff, low: diff - half, high: diff + half, p: tTwoSided(diff / se, df) };
}

export const POWER_Z = { 80: 0.8416212, 90: 1.2815516 };
// People needed in total, rounded up to whole blocks of four.
export function sampleSize({ diff, sd, power }) {
  if (!(diff > 0) || !(sd > 0) || !POWER_Z[power]) throw new RangeError('Bad plan');
  const perFlow = Math.ceil(2 * (((1.9599640 + POWER_Z[power]) * sd) / diff) ** 2 + 1);
  return Math.ceil((perFlow * 2) / 4) * 4;
}

export function analyse(records) {
  const flows = {};
  for (const arm of ARMS) {
    const all = records.filter((r) => r.flow === arm), done = all.filter((r) => r.status === 'done');
    const scores = done.map(quizScore);
    flows[arm] = {
      n: done.length, stopped: all.filter((r) => r.status === 'stopped').length, unfinished: all.filter((r) => r.status === 'started').length,
      scores, mean: done.length ? mean(scores) : null,
      byQuestion: Object.fromEntries(QUIZ.map((q) => [q.id, done.filter((r) => r.answers[q.id] === 0).length])),
      task: done.map(taskScore), caught: done.map(caught), opened: done.map((r) => r.opened), seconds: done.map((r) => r.seconds),
      ratings: Object.fromEntries(RATINGS.map((q) => [q.id, done.map((r) => r[q.id])])),
    };
  }
  const [a, b] = ARMS.map((k) => flows[k]);
  return { flows, quiz: compare(a.scores, b.scores), task: compare(a.task, b.task) };
}

// One plain sentence that says no more than the interval allows. `worth` is the smallest difference that matters.
export function verdict(c, worth) {
  if (!c || c.p === null) return 'Too little data to compare the flows.';
  const size = (x) => Math.abs(x).toFixed(1);
  if (c.low > 0 || c.high < 0) {
    const [near, far] = [Math.abs(c.low), Math.abs(c.high)].sort((x, y) => x - y);
    return `People understood more after "${FLOWS[ARMS[c.low > 0 ? 1 : 0]].name}": ${size(c.diff)} more right answers out of ${QUIZ.length}, likely between ${near.toFixed(1)} and ${far.toFixed(1)}.`;
  }
  if (c.low > -worth && c.high < worth) return `Any difference is smaller than ${worth} ${worth === 1 ? 'question' : 'questions'}, so the flows teach about equally well.`;
  return 'No clear difference. The data still fits either flow being better.';
}

const FIELDS = ['participant', 'flow', 'status', 'started', 'version', 'code', 'seconds', ...QUIZ.map((q) => `q_${q.id}`), ...TASK.items.map((i) => `keep_${i.id}`), 'opened', ...RATINGS.map((r) => r.id)];
const quote = (v) => (/[",\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

export function toCsv(records) {
  const row = (r) => [r.id, r.flow, r.status, r.started, r.version, r.code, r.seconds,
    ...QUIZ.map((q) => r.answers?.[q.id]), ...TASK.items.map((i) => { const k = r.checks?.[i.id]; return k === undefined ? '' : +k; }),
    r.opened, ...RATINGS.map((q) => r[q.id])].map((v) => quote(String(v ?? ''))).join(',');
  return [FIELDS.join(','), ...records.map(row)].join('\n') + '\n';
}

function splitCsv(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  return rows.filter((r) => r.length > 1);
}

// Reads a results file. A row that breaks a rule stops the import with its line number, so bad data never slips in.
export function fromCsv(text) {
  const [head, ...rows] = splitCsv(text.trim().replace(/^\uFEFF/, ''));
  if (!head || head.join() !== FIELDS.join()) throw new Error('This is not a results file from this study.');
  return rows.map((cells, n) => {
    const v = Object.fromEntries(FIELDS.map((f, i) => [f, cells[i] ?? '']));
    const bad = (why) => { throw new Error(`Row ${n + 2}: ${why}`); };
    const whole = (f, lo, hi) => { const x = Number(v[f]); if (v[f] === '' || !Number.isInteger(x) || x < lo || x > hi) bad(`${f} should be a whole number from ${lo} to ${hi}`); return x; };
    if (cells.length !== FIELDS.length) bad('wrong number of columns');
    if (!ARMS.includes(v.flow)) bad('unknown flow');
    if (!['done', 'stopped', 'started'].includes(v.status)) bad('unknown status');
    if (Number.isNaN(Date.parse(v.started))) bad('bad start time');
    if (v.version !== VERSION) bad(`made with version ${v.version} of the questions, not ${VERSION}`);
    const r = { id: whole('participant', 1, MAX_ID), flow: v.flow, status: v.status, started: v.started, version: v.version, code: v.code };
    if (assign(r.id, r.code) !== r.flow) bad('the flow does not match the participant number');
    if (r.status !== 'done') return r;
    r.seconds = whole('seconds', 0, 86400);
    r.answers = Object.fromEntries(QUIZ.map((q) => [q.id, whole(`q_${q.id}`, -1, 2)]));
    r.checks = Object.fromEntries(TASK.items.map((i) => [i.id, whole(`keep_${i.id}`, 0, 1) === 1]));
    r.opened = whole('opened', 0, TASK.items.length);
    for (const q of RATINGS) r[q.id] = whole(q.id, 1, 5);
    return r;
  });
}

// Joins files from several devices. The same session twice counts once. Two people on one number is an error.
export function merge(have, add) {
  const out = [...have];
  for (const r of add) {
    if (have.length + add.length && out.some((o) => o.code !== r.code)) throw new Error('These results use a different study code.');
    const at = out.findIndex((o) => o.id === r.id);
    if (at < 0) out.push(r);
    else if (out[at].started !== r.started) throw new Error(`Participant ${r.id} appears twice with different sessions.`);
    else if (out[at].status === 'started') out[at] = r;
  }
  return out.sort((x, y) => x.id - y.id);
}

// Made-up people, for testing the sums and showing the results page. Both flows use the same
// chances unless `boost` is set, so any gap you see is luck. Never saved with real answers.
export function madeUp(count, seed, { base = 0.65, spread = 0.18, boost = 0 } = {}) {
  const rand = rng(seed), clamp = (x) => Math.min(0.98, Math.max(0.05, x));
  return Array.from({ length: count }, (_, k) => {
    const id = k + 1, flow = assign(id, seed), skill = base + spread * (rand() + rand() + rand() - 1.5) * 2 + (flow === 'try' ? boost : 0);
    const hit = () => rand() < clamp(skill);
    return {
      id, flow, status: 'done', started: '2000-01-01T00:00:00.000Z', version: VERSION, code: seed, seconds: 40 + Math.floor(rand() * 90),
      answers: Object.fromEntries(QUIZ.map((q) => [q.id, hit() ? 0 : [-1, 1, 2][Math.floor(rand() * 3)]])),
      checks: Object.fromEntries(TASK.items.map((i) => [i.id, hit() ? i.ok : !i.ok])),
      opened: Math.floor(rand() * 7), ease: 1 + Math.floor(rand() * 5), trust: 1 + Math.floor(rand() * 5),
    };
  });
}

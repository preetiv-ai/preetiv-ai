// Monthly cost of live and batch scoring. Used by the page and by tests/test_cost.py.
const DAYS = 365 / 12;

// Traffic for each hour of a day, averaging 1 and reaching `peak` at the busiest hour.
function dayShape(peak) {
  const at = k => Array.from({length: 24}, (_, h) => ((1 + Math.cos((h - 14) / 12 * Math.PI)) / 2) ** k);
  const ratio = v => Math.max(...v) * 24 / v.reduce((a, b) => a + b);
  let lo = 0, hi = 200;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; ratio(at(mid)) < peak ? lo = mid : hi = mid; }
  const v = at(lo), mean = v.reduce((a, b) => a + b) / 24;
  return v.map(x => x / mean);
}

// Most requests a second one machine can take with 95% of answers inside `limit` ms.
// Reads between the measured loads. Null if even the lightest load is too slow.
function safeRate(loads, limit) {
  let best = null;
  for (let i = 0; i < loads.length; i++) {
    const b = loads[i], a = loads[i - 1];
    if (b.p95 <= limit) { best = b.rate; continue; }
    if (a) best = a.rate + (b.rate - a.rate) * (limit - a.p95) / (b.p95 - a.p95);
    break;
  }
  return best;
}

function live({perDay, peak, safe, price, least, scale}) {
  const need = dayShape(peak).map(x => Math.max(least, Math.ceil(perDay / 86400 * x / safe - 1e-9)));
  const top = Math.max(...need);
  const hours = (scale ? need.reduce((a, b) => a + b) : top * 24) * DAYS;
  return {cost: hours * price, machines: top, hours, busy: perDay * DAYS / 3600 / safe / hours};
}

// `used` is the share of batch results anyone ever looks at. Machines are billed for at least a minute.
function batch({perDay, used, perSec, startup, runs, price}) {
  const scored = perDay / used, work = scored / runs / perSec, window = 86400 / runs;
  const machines = Math.max(1, Math.ceil(work / Math.max(1, window - startup)));
  const each = Math.max(60, work / machines + startup);
  return {cost: each * machines * runs * DAYS / 3600 * price, scored, machines, minutes: each / 60};
}

if (typeof module !== "undefined") module.exports = {dayShape, safeRate, live, batch, DAYS};

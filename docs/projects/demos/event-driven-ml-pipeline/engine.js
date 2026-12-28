// The pipeline's features and model again, in JavaScript, so the page can score a customer live.
// tests/engine.test.mjs checks both against Python.
const Engine = (() => {
  const DAY = 86400;
  function features(events, now) {
    const orders = events.filter(e => !e[2] && e[0] <= now).sort((a, b) => a[0] - b[0]);
    const since = d => orders.filter(e => e[0] > now - d * DAY);
    const sum = list => list.reduce((s, e) => s + e[1], 0);
    const d90 = since(90), d365 = since(365), n = orders.length;
    return [n ? (now - orders[n - 1][0]) / DAY : NaN, since(30).length, d90.length, d365.length, sum(d90),
      d365.length ? sum(d365) / d365.length : NaN,
      events.filter(e => e[2] && e[0] > now - 90 * DAY && e[0] <= now).length,
      n ? (now - orders[0][0]) / DAY : NaN];
  }
  function score(m, x) {
    let total = m.base;
    for (let i of m.roots) {
      while (!m.leaf[i]) {
        const v = x[m.feature[i]];
        i = (Number.isNaN(v) ? m.missing_left[i] : v <= m.value[i]) ? m.left[i] : m.right[i];
      }
      total += m.value[i];
    }
    return 1 / (1 + Math.exp(-total));
  }
  // Moments at which each schedule works out a new score, between two times.
  function moments(events, plan, checks, from, to) {
    const times = [...new Set(events.map(e => e[0]))].sort((a, b) => a - b).filter(t => t <= to), out = [];
    if (plan === 'night' || plan === 'week') {
      const step = (plan === 'night' ? 1 : 7) * DAY;
      for (let t = Math.floor(from / step) * step; t <= to; t += step) out.push(t);
      return out;
    }
    times.forEach((t, i) => {
      out.push(t);
      if (plan === 'timer') for (const d of checks) {
        const at = t + d * DAY;
        if (at <= to && at < (times[i + 1] ?? Infinity)) out.push(at);
      }
    });
    return out;
  }
  return {DAY, features, score, moments};
})();
if (typeof module !== 'undefined') module.exports = Engine;

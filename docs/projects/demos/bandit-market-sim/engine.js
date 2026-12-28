// Market generator, fees and the trading loop. Works in Node and as a plain <script>.
(function (root) {
  'use strict';
  const YEAR = 252; // trading days
  const ASSETS = ['Kauri', 'Tui', 'Pounamu', 'Fern', 'Kea', 'Cash'];
  const SAFE = 5; // index of cash

  // Small seeded generator (mulberry32), so every run can be repeated exactly.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let spare = null;
    const normal = () => {
      if (spare !== null) { const s = spare; spare = null; return s; }
      const r = Math.sqrt(-2 * Math.log(1 - u())), th = 2 * Math.PI * u();
      spare = r * Math.sin(th);
      return r * Math.cos(th);
    };
    return { u, normal, int: n => Math.floor(u() * n) };
  }

  const MARKETS = {
    steady: 'Steady: each asset keeps its own trend',
    shifting: 'Shifting: trends are redrawn about once a year',
    crash: 'Crash: everything falls together for 60 days',
    none: 'No edge: all five assets have the same trend',
  };

  // Daily log returns. Each risky asset = its trend + a shared market move + its own noise.
  // `signal` multiplies how far apart the assets' trends are. At 1 they typically sit about
  // 15 points a year apart, which is already generous compared with real markets.
  function makeMarket({ kind = 'steady', days = 1260, seed = 1, signal = 1 } = {}) {
    if (!MARKETS[kind]) throw new Error('Unknown market: ' + kind);
    const g = rng(seed), k = SAFE;
    const average = 0.07 / YEAR, spread = (kind === 'none' ? 0 : 0.15 * signal) / YEAR;
    const safe = 0.03 / YEAR, common = 0.008, own = 0.012;
    const draw = () => Array.from({ length: k }, () => average + spread * g.normal());
    let trend = draw();
    const crashAt = kind === 'crash' ? Math.floor(days * (0.25 + 0.5 * g.u())) : -1;
    const returns = [], trends = [], shifts = [];
    for (let t = 0; t < days; t++) {
      if (kind === 'shifting' && t && g.u() < 1 / YEAR) { trend = draw(); shifts.push(t); }
      const falling = crashAt >= 0 && t >= crashAt && t < crashAt + 60;
      if (falling && t === crashAt) shifts.push(t);
      const now = trend.map(x => x + (falling ? -0.008 : 0));
      const m = common * (falling ? 2 : 1) * g.normal();
      returns.push([...now.map(x => x + m + own * g.normal()), safe]);
      trends.push([...now, safe]);
    }
    return { kind, days, seed, signal, returns, trends, shifts, safe, noise: Math.hypot(common, own) };
  }

  // Trade one market with one strategy. The strategy holds one asset at a time.
  // Order each day: choose using past days only, pay fees, then earn that day's return.
  // Fee is a fraction per buy or sell; swapping two risky assets is a sell plus a buy.
  function run(market, strategy, { fee = 0.001 } = {}) {
    const legs = (a, b) => (a === b ? 0 : (a !== SAFE) + (b !== SAFE));
    let held = SAFE, log = 0, trades = 0, fees = 0, best = 0, exposed = 0;
    const picks = [], wealth = [1], explored = [];
    for (let t = 0; t < market.days; t++) {
      const arm = strategy.pick(t, held, market.trends[t]);
      const n = legs(held, arm);
      if (n) { trades++; const c = n * Math.log(1 - fee); log += c; fees -= c; }
      held = arm;
      const r = market.returns[t];
      log += r[arm];
      strategy.learn(arm, r[arm], r);
      picks.push(arm);
      explored.push(!!strategy.exploring);
      if (arm !== SAFE) exposed++;
      const top = Math.max(...market.trends[t]);
      if (market.trends[t][arm] >= top - 1e-12) best++;
      wealth.push(Math.exp(log));
    }
    const years = market.days / YEAR;
    return { picks, explored, wealth, trades, growth: log / years, feeDrag: fees / years,
      bestShare: best / market.days, invested: exposed / market.days };
  }

  // Benchmark: split money evenly across the five risky assets on day one, then do nothing.
  function buyAndHold(market, { fee = 0.001 } = {}) {
    const v = Array(SAFE).fill((1 - fee) / SAFE), wealth = [1];
    for (const r of market.returns) {
      for (let i = 0; i < SAFE; i++) v[i] *= Math.exp(r[i]);
      wealth.push(v.reduce((a, b) => a + b, 0));
    }
    return { wealth, trades: 1, growth: Math.log(wealth[market.days]) / (market.days / YEAR) };
  }

  const api = { YEAR, ASSETS, SAFE, MARKETS, rng, makeMarket, run, buyAndHold };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);

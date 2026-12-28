// The strategies. Each has pick(day, held, trends) and learn(arm, reward, allReturns).
// Only `oracle` may read trends, and only `watcher` may read allReturns.
(function (root) {
  'use strict';
  const E = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
  const { SAFE, YEAR } = E, K = SAFE;
  const NOISE = Math.hypot(0.008, 0.012); // daily noise the strategies assume

  // Running average return per asset. memory < 1 fades old days out.
  // Cash pays a published rate, so its estimate is known from the start.
  function averages(memory = 1) {
    const sum = Array(K).fill(0), n = Array(K).fill(0), seen = Array(K).fill(false);
    return {
      n, seen,
      fade() { if (memory < 1) for (let i = 0; i < K; i++) { sum[i] *= memory; n[i] *= memory; } },
      add(i, r) { if (i < K) { sum[i] += r; n[i]++; seen[i] = true; } },
      mean: i => (i === SAFE ? 0.03 / YEAR : n[i] > 0 ? sum[i] / n[i] : 0),
    };
  }
  const argmax = f => { let b = 0; for (let i = 1; i <= K; i++) if (f(i) > f(b)) b = i; return b; };

  // Shared shell: only reconsider every `every` days, and try each asset once first.
  function bandit(choose, { every = 1, memory = 1, warmup = true } = {}, g) {
    const a = averages(memory), order = [0, 1, 2, 3, 4];
    for (let i = K - 1; i > 0; i--) { const j = g.int(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    return {
      exploring: false, a,
      estimate: i => a.mean(i),
      pick(t, held) {
        if (t % every) return held;
        const fresh = warmup ? order.find(i => !a.seen[i]) : undefined;
        if (fresh !== undefined) { this.exploring = true; return fresh; }
        const greedy = argmax(a.mean);
        const arm = choose(a, t, greedy);
        this.exploring = arm !== greedy;
        return arm;
      },
      learn(arm, r) { a.fade(); a.add(arm, r); },
    };
  }

  const STRATEGIES = {
    epsilon: { name: 'ε-greedy', about: 'Holds the best average so far. With chance ε it tries a random asset.',
      make: (o, g) => bandit((a, t, greedy) => (g.u() < o.epsilon ? g.int(K) : greedy), o, g),
      defaults: { epsilon: 0.1, every: 1 } },
    decay: { name: 'Decaying ε', about: 'ε-greedy that explores less and less as reviews pass.',
      make: (o, g) => bandit((a, t, greedy) => (g.u() < Math.min(1, o.epsilon / Math.sqrt(1 + t / o.every)) ? g.int(K) : greedy), o, g),
      defaults: { epsilon: 1, every: 1 } },
    forget: { name: 'Forgetful ε', about: 'ε-greedy that fades out old days, so it can follow changing trends.',
      make: (o, g) => bandit((a, t, greedy) => (g.u() < o.epsilon ? g.int(K) : greedy), { ...o, memory: 1 - 1 / o.window }, g),
      defaults: { epsilon: 0.1, every: 1, window: 252 } },
    ucb: { name: 'UCB', about: 'Adds a bonus to assets it has tried less, then holds the highest total.',
      make: (o, g) => bandit((a, t) => argmax(i => a.mean(i) + (i === SAFE ? 0 : o.bonus * NOISE * Math.sqrt(2 * Math.log(t + 1) / a.n[i]))), o, g),
      defaults: { bonus: 1, every: 1 } },
    thompson: { name: 'Thompson sampling', about: 'Keeps a range of belief about each asset, draws one guess from each, and holds the best draw.',
      make: (o, g) => {
        const prior = o.prior / YEAR, mid = 0.07 / YEAR;
        const post = (a, i) => {
          const p = 1 / prior ** 2, q = a.n[i] / NOISE ** 2;
          return { m: (p * mid + q * a.mean(i)) / (p + q), s: Math.sqrt(1 / (p + q)) };
        };
        const b = bandit(a => {
          const d = [0, 1, 2, 3, 4].map(i => { const x = post(a, i); return x.m + x.s * g.normal(); });
          return argmax(i => (i === SAFE ? a.mean(i) : d[i]));
        }, { ...o, warmup: false }, g);
        b.estimate = i => (i === SAFE ? b.a.mean(i) : post(b.a, i).m);
        return b;
      },
      defaults: { prior: 0.15, every: 1 } },
    watcher: { name: 'Price watcher', about: 'Not a bandit. Reads all five prices every day and holds the best average so far.',
      make: (o, g) => {
        const b = bandit((a, t, greedy) => greedy, { ...o, warmup: false }, g);
        b.learn = (arm, r, all) => { b.a.fade(); for (let i = 0; i < K; i++) b.a.add(i, all[i]); };
        return b;
      },
      defaults: { every: 1 } },
    random: { name: 'Random', about: 'Picks any of the five risky assets at each review. Learns nothing.',
      make: (o, g) => bandit(() => g.int(K), { ...o, warmup: false }, g), defaults: { every: 1 } },
    oracle: { name: 'Oracle', about: 'Cheats: it is told the true trends. A ceiling, not a strategy.',
      make: () => ({ exploring: false, estimate: () => 0, learn() {},
        pick(t, held, trends) { const b = argmax(i => trends[i]); return trends[held] >= trends[b] ? held : b; } }),
      defaults: {} },
  };
  const make = (id, options = {}, seed = 1) => STRATEGIES[id].make({ ...STRATEGIES[id].defaults, ...options }, E.rng(seed ^ 0x5bd1e995));

  const api = { STRATEGIES, make };
  if (typeof module !== 'undefined') module.exports = api; else root.Strategies = api;
})(this);

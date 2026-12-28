// The same rollout controller as canary/controller.py, for one rollout at a time, plus the simulated service.
// tests/test_parity.py feeds both the same counts and checks that they agree minute by minute.
const Canary = (() => {
  const RUNNING = 0, WATCHING = 1, DONE = 2, HELD = 3, ROLLED_BACK = 4;
  const DEFAULTS = {
    rule: "evidence", stages: [0.01, 0.05, 0.25, 0.5], bake: 30, horizon: 1440, watch: 200,
    alpha: 0.05, tolerated: [1.25, 1.25, 1.05], unsafe: [2, 1.5, 1.2], negligible: [0.001, 0.001],
    label_gate: 0.05, min_labels: 500, cover: 0, restart_every: 30,
    max_error: 0.01, max_slow: 0.01, failed_checks: 10, min_requests: 100, min_events: 5, z: 2.128,
  };
  const WORSE_BY = [1.1, 1.3, 1.7, 2.5, 5, 20], FIRST = 0.5;
  const chance = (ratio, share) => ratio * share / (ratio * share + 1 - share);
  const logadd = (a, b) => { const m = Math.max(a, b); return m === -Infinity ? m : m + Math.log1p(Math.exp(Math.min(a, b) - m)); };

  class Evidence {
    constructor(tolerated, unsafe, restarts) {
      Object.assign(this, { tolerated, unsafe, restarts, unused: 1 - FIRST, safe: 0, rare: 0, started: 0 });
      this.total = WORSE_BY.map(() => 0);
      this.stakes = WORSE_BY.map(() => Math.log(FIRST));
    }
    restart() {
      if (this.started >= this.restarts) return;
      this.started++;
      const stake = (1 - FIRST) / this.restarts;
      this.stakes = this.stakes.map((s, i) => logadd(s, Math.log(stake) - this.total[i]));
      this.unused -= stake;
    }
    add(share, stable, fresh, size = 1) {
      share = Math.min(Math.max(share, 1e-9), 1 - 1e-9);
      const bet = (p, q) => fresh * Math.log1p(size * (q / p - 1)) + stable * Math.log1p(size * ((1 - q) / (1 - p) - 1));
      const p = chance(this.tolerated, share);
      WORSE_BY.forEach((w, i) => { this.total[i] += bet(p, chance(this.tolerated * w, share)); });
      this.safe += bet(chance(this.unsafe, share), chance(1, share));
    }
    addRate(requests, bad, negligible) {
      const low = negligible / 4;
      this.rare += bad * Math.log(low / negligible) + (requests - bad) * Math.log((1 - low) / (1 - negligible));
    }
    cleared(limit) { return this.safe >= limit || this.rare >= limit; }
    worse() {
      const each = this.total.map((t, i) => t + this.stakes[i]), top = Math.max(...each);
      const bets = top + Math.log(each.reduce((s, e) => s + Math.exp(e - top), 0) / each.length);
      return logadd(bets, Math.log(Math.max(this.unused, 1e-300)));
    }
  }

  // Each rule's observe() returns three numbers: how close each measure is to a rollback, where 1 means roll back.
  class EvidenceRule {
    constructor(c) {
      this.c = c;
      const restarts = Math.max(1, Math.floor((c.horizon + c.watch) / c.restart_every));
      this.m = c.tolerated.map((t, i) => new Evidence(t, c.unsafe[i], restarts));
      this.labels = this.spanned = 0;
      this.limit = Math.log(3 / c.alpha);
    }
    observe(minute, share, x) {
      const c = this.c, [errors, slow, mistakes] = this.m;
      if (minute && minute % c.restart_every === 0) this.m.forEach(m => m.restart());
      errors.add(share, x.sErrors, x.nErrors);
      slow.add(share, x.sSlow, x.nSlow);
      errors.addRate(x.nRequests, x.nErrors, c.negligible[0]);
      slow.addRate(x.nRequests, x.nSlow, c.negligible[1]);
      mistakes.add(x.labelShare, x.sCost[0], x.nCost[0], 0.5);
      mistakes.add(x.labelShare, x.sCost[1], x.nCost[1], 1);
      this.labels += x.nLabels;
      this.spanned += x.nLabels > 0 ? 1 : 0;
      return this.m.map(m => m.worse() / this.limit);
    }
    waitingFor(share, last) {
      const c = this.c, limit = -Math.log(c.alpha);
      if (share >= c.label_gate && this.labels < c.min_labels) return "results to come back";
      if (share >= c.label_gate && this.spanned < c.cover * 0.95) return "a full day of results";
      if (last && !this.m.every(m => m.cleared(limit))) return "proof that it is safe";
      return "";
    }
  }
  class LimitsRule {
    constructor(c) { this.c = c; this.failed = 0; this.bad = false; }
    observe(minute, share, x) {
      const n = Math.max(x.nRequests, 1), e = x.nErrors / n > this.c.max_error, s = x.nSlow / n > this.c.max_slow;
      this.bad = e || s;
      if (this.bad) this.failed++;
      const near = this.failed / this.c.failed_checks;
      if (near < 1) return [near, near, 0];
      return e ? [near, 0.999, 0] : [0.999, near, 0];
    }
    waitingFor() { return this.bad ? "a clean minute" : ""; }
  }
  class RepeatedRule {
    constructor(c) { this.c = c; this.sum = [0, 1, 2].map(() => [0, 1].map(() => [0, 0, 0, 0])); }
    observe(minute, share, x) {
      const put = (m, v, a) => a.forEach((k, i) => { this.sum[m][v][i] += k; });
      put(0, 0, [x.sRequests, x.sErrors, x.sErrors, x.sErrors]); put(0, 1, [x.nRequests, x.nErrors, x.nErrors, x.nErrors]);
      put(1, 0, [x.sRequests, x.sSlow, x.sSlow, x.sSlow]); put(1, 1, [x.nRequests, x.nSlow, x.nSlow, x.nSlow]);
      [[x.sLabels, x.sCost], [x.nLabels, x.nCost]].forEach(([n, [h, f]], v) => put(2, v, [n, h * 0.5 + f, h * 0.25 + f, h + f]));
      return this.sum.map(([s, n]) => {
        const part = a => { const k = Math.max(a[0], 1), mean = a[1] / k; return [mean, Math.max(a[2] / k - mean * mean, 0) / k]; };
        const [ms, vs] = part(s), [mn, vn] = part(n);
        const z = (mn - ms) / Math.sqrt(Math.max(vs + vn, 1e-300));
        return n[0] >= this.c.min_requests && n[3] >= this.c.min_events ? (z > this.c.z ? Math.max(z / this.c.z, 1) : z / this.c.z) : 0;
      });
    }
    waitingFor() { return ""; }
  }
  const RULES = { evidence: EvidenceRule, limits: LimitsRule, repeated: RepeatedRule };

  class Controller {
    constructor(settings) {
      this.c = { ...DEFAULTS, ...settings };
      this.rule = new RULES[this.c.rule](this.c);
      Object.assign(this, { stage: 0, since: 0, status: RUNNING, why: -1, ended: -1, fullAt: -1, minute: 0, near: [0, 0, 0], waiting: "" });
    }
    get share() { return [...this.c.stages, 1, 0][this.stage]; }
    get active() { return this.status <= WATCHING; }
    end(status) { this.status = status; this.ended = this.minute; }
    step(x) {
      const c = this.c, full = c.stages.length, share = this.share;
      this.since++;
      this.near = this.rule.observe(this.minute, share, x);
      this.minute++;
      if (!this.active) return;
      if (this.near.some(n => n >= 1)) {
        this.why = this.near.findIndex(n => n >= 1);
        this.stage = full + 1;
        this.end(ROLLED_BACK);
        return;
      }
      if (this.status === WATCHING) { if (this.since >= c.watch) this.end(DONE); return; }
      const last = this.stage === full - 1;
      this.waiting = this.rule.waitingFor(share, last);
      if (this.since >= c.bake && !this.waiting) {
        this.stage++;
        this.since = 0;
        if (last) { this.status = WATCHING; this.fullAt = this.minute; }
      }
      if (this.status === RUNNING && this.minute >= c.horizon) this.end(HELD);
    }
  }

  // ---- the simulated service (see flights/simulate.py) ----
  const SCENARIOS = {
    same: { name: "Nothing changed", old: 3, new: 3, good: true },
    better: { name: "A better model", old: 1, new: 3, good: true },
    outage: { name: "An outage that hits both versions", old: 3, new: 3, outage: true, good: true },
    crash: { name: "Crashes on 5% of requests", old: 3, new: 3, errors: 0.05 },
    leak: { name: "Fails a little more often", old: 3, new: 3, errors: 0.004 },
    slow: { name: "Slower answers", old: 3, new: 3, slow: 0.01 },
    load: { name: "Slows down only under load", old: 3, new: 3, slow: 0.02, above: 0.2 },
    later: { name: "Breaks after an hour", old: 3, new: 3, slow: 0.02, after: 60 },
    worse: { name: "Worse predictions", old: 3, new: 4 },
  };
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  function binomial(r, n, p) {
    if (n <= 0 || p <= 0) return 0;
    if (p >= 1) return n;
    if (p > 0.5) return n - binomial(r, n, 1 - p);
    if (n * p > 40) return Math.min(n, Math.max(0, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * normal(r))));
    let k = -1, at = 0;                                   // jump from success to success
    const log = Math.log1p(-p);
    do { at += Math.floor(Math.log(1 - r()) / log) + 1; k++; } while (at <= n);
    return k;
  }
  const poisson = (r, m) => m > 40 ? Math.max(0, Math.round(m + Math.sqrt(m) * normal(r))) : binomial(r, 100000, m / 100000);

  class Service {
    constructor(table, scenario, traffic, seed, wait) {
      Object.assign(this, { table, traffic, wait, past: [] });
      this.sc = { errors: 0.001, slow: 0.002, after: 0, above: 0, ...scenario };
      const r = this.r = random(seed);
      this.day = Math.floor(r() * (table.days - 3));
      this.start = 480 + Math.floor(r() * 480);
      this.outageAt = 10 + Math.floor(r() * 100);
      const h = table.by_hour.map(x => Math.max(x, 0.1)), mean = h.reduce((a, b) => a + b) / 24;
      this.hourly = h.map(x => x / mean);
    }
    minute(t, share) {
      const { r, sc, table } = this, clock = this.start + t, hour = Math.floor(clock / 60) % 24, day = this.day + Math.floor(clock / 1440);
      const n = poisson(r, this.traffic * this.hourly[hour]), nReq = binomial(r, n, share), sReq = n - nReq;
      const broken = t >= sc.after && share >= sc.above, out = sc.outage && t >= this.outageAt && t < this.outageAt + 20;
      const cost = (k, v) => {
        const i = (day * 24 + hour) * 2, a = table.shares[v][i] / 1000, b = table.shares[v][i + 1] / 1000, one = binomial(r, k, a);
        return [one, binomial(r, k - one, Math.min(1, b / Math.max(1 - a, 1e-9)))];
      };
      this.past.push({ share, sReq, nReq, sCost: cost(sReq, sc.old), nCost: cost(nReq, sc.new) });
      const late = t >= this.wait ? this.past[t - this.wait] : { share: 0, sReq: 0, nReq: 0, sCost: [0, 0], nCost: [0, 0] };
      return {
        sRequests: sReq, nRequests: nReq,
        sErrors: binomial(r, sReq, out ? 0.05 : 0.001), nErrors: binomial(r, nReq, out ? 0.05 : broken ? sc.errors : 0.001),
        sSlow: binomial(r, sReq, 0.002), nSlow: binomial(r, nReq, broken ? sc.slow : 0.002),
        labelShare: late.share, sLabels: late.sReq, nLabels: late.nReq, sCost: late.sCost, nCost: late.nCost,
      };
    }
  }
  return { Controller, Service, SCENARIOS, DEFAULTS, RUNNING, WATCHING, DONE, HELD, ROLLED_BACK };
})();
if (typeof module !== "undefined") module.exports = Canary;

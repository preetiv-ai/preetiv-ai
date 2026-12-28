// Ways to decide which robot takes which order. Each one is a function that
// looks at the simulation and hands out orders with sim.give(robot, order).
(function (root) {
'use strict';

const free = sim => sim.robots.filter(b => !b.load && !b.queue.length);
const unassigned = sim => sim.open.filter(o => !o.robot);

// The lowest-cost pairing of rows to columns (Hungarian method, rows <= columns).
// Returns the column chosen for each row.
function hungarian(cost) {
  const n = cost.length, m = n ? cost[0].length : 0;
  const u = new Float64Array(n + 1), v = new Float64Array(m + 1), p = new Int32Array(m + 1), way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = new Float64Array(m + 1).fill(Infinity), used = new Uint8Array(m + 1);
    do {
      used[j0] = 1;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) {
        const c = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (c < min[j]) { min[j] = c; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      j0 = j1;
    } while (p[j0]);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = new Array(n);
  for (let j = 1; j <= m; j++) if (p[j]) out[p[j] - 1] = j - 1;
  return out;
}

// Re-plan everything nobody has picked up yet, every step. `patience` is how many
// steps of walking one step of waiting is worth.
function matching(patience) {
  return sim => {
    const robots = sim.robots.filter(b => !b.load), orders = sim.open;
    if (!robots.length || !orders.length) return;
    // The half step off keeps a robot on its current order when two plans tie.
    const cost = (b, o) => sim.floor.dist(b.pos, o.pick) - patience * (sim.t - o.born) - (o.robot === b ? 0.5 : 0);
    const flip = robots.length > orders.length, rows = flip ? orders : robots, cols = flip ? robots : orders;
    const pick = hungarian(rows.map(r => cols.map(c => flip ? cost(c, r) : cost(r, c))));
    const pairs = pick.map((c, r) => flip ? [cols[c], rows[r]] : [rows[r], cols[c]]);
    const keep = new Set(pairs.filter(([b, o]) => o.robot === b).map(([, o]) => o));
    for (const o of orders) if (o.robot && !keep.has(o)) sim.release(o);
    for (const [b, o] of pairs) if (o.robot !== b) sim.give(b, o);
  };
}

// One robot's bid: how much later its own deliveries would finish, in total,
// if it took this order at the best point in its queue. Uses only its own plan.
function bid(floor, robot, order) {
  let t = 0, pos = robot.pos;
  if (robot.load) { t = floor.dist(pos, robot.load.drop); pos = robot.load.drop; }
  const total = q => {
    let s = 0, now = t, at = pos;
    for (const o of q) { now += floor.dist(at, o.pick) + floor.dist(o.pick, o.drop); at = o.drop; s += now; }
    return s;
  };
  const q = robot.queue, base = total(q);
  let best = Infinity, at = 0;
  for (let i = 0; i <= q.length; i++) {
    const price = total([...q.slice(0, i), order, ...q.slice(i)]) - base;
    if (price < best) { best = price; at = i; }
  }
  return { price: best, at };
}

const strategies = {
  random: { name: 'Random', how: 'The oldest order goes to any free robot.', assign(sim) {
    const f = free(sim);
    for (const o of unassigned(sim)) { if (!f.length) return; sim.give(f.splice((sim.rand() * f.length) | 0, 1)[0], o); }
  } },
  oldest: { name: 'Oldest first', how: 'The oldest order goes to the nearest free robot.', assign(sim) {
    const f = free(sim);
    for (const o of unassigned(sim)) {
      if (!f.length) return;
      const d = sim.floor.distTo(o.pick);
      let k = 0;
      for (let i = 1; i < f.length; i++) if (d[f[i].pos] < d[f[k].pos]) k = i;
      sim.give(f.splice(k, 1)[0], o);
    }
  } },
  closest: { name: 'Closest pair', how: 'The free robot and order nearest to each other are paired, then the next nearest.', assign(sim) {
    const f = free(sim), orders = unassigned(sim);
    while (f.length && orders.length) {
      let best = Infinity, bi = 0, oi = 0;
      orders.forEach((o, i) => { const d = sim.floor.distTo(o.pick); f.forEach((b, j) => { if (d[b.pos] < best) { best = d[b.pos]; bi = j; oi = i; } }); });
      sim.give(f.splice(bi, 1)[0], orders.splice(oi, 1)[0]);
    }
  } },
  auction: { name: 'Auction', how: 'Every robot, even a busy one, bids on each new order. The lowest bid adds it to its own queue.', assign(sim) {
    if (!sim.robots.length) return;
    for (const o of unassigned(sim)) {
      let win = null;
      for (const b of sim.robots) { const offer = bid(sim.floor, b, o); if (!win || offer.price < win.price) win = { ...offer, b }; }
      sim.give(win.b, o, win.at);
    }
  } },
  match: { name: 'Best match', how: 'Every step, a planner finds the pairing with the least walking and swaps orders between robots if that helps.', assign: matching(0) },
  patient: { name: 'Patient match', how: 'Best match, but an order becomes more urgent the longer it waits.', assign: matching(0.1) },
};

const api = { strategies, hungarian, bid, matching };
if (typeof module !== 'undefined') module.exports = api; else root.Allocation = api;
})(typeof window === 'undefined' ? globalThis : window);

// Warehouse simulation: the floor, the orders, how robots move, and the clock.
// Works in Node (require) and in the browser (window.Warehouse).
(function (root) {
'use strict';

// Small seeded random generator (mulberry32), so every run can be repeated.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- The floor ------------------------------------------------------------
// Racks are 2 wide and 4 deep with one-robot-wide aisles between them.
// Packing stations sit along the bottom wall.
function makeFloor() {
  const W = 25, H = 13;
  const isRack = (x, y) => x % 3 !== 0 && ((y >= 1 && y <= 4) || (y >= 6 && y <= 9));
  const n = W * H, open = new Uint8Array(n), shelves = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x;
    if (!isRack(x, y)) open[c] = 1;
    // A robot picks from the aisle next to the shelf.
    else shelves.push({ cell: c, pick: x % 3 === 1 ? c - 1 : c + 1 });
  }
  const near = Array.from({ length: n }, (_, c) => {
    if (!open[c]) return [];
    const x = c % W, y = (c / W) | 0, out = [];
    if (x > 0 && open[c - 1]) out.push(c - 1);
    if (x < W - 1 && open[c + 1]) out.push(c + 1);
    if (y > 0 && open[c - W]) out.push(c - W);
    if (y < H - 1 && open[c + W]) out.push(c + W);
    return out;
  });
  const stations = [2, 7, 12, 17, 22].map(x => (H - 1) * W + x);
  const cells = [];
  for (let c = 0; c < n; c++) if (open[c]) cells.push(c);

  // Walking distance from every cell to `goal`, by breadth-first search.
  const maps = new Map();
  function distTo(goal) {
    let d = maps.get(goal);
    if (d) return d;
    d = new Int16Array(n).fill(-1);
    d[goal] = 0;
    const q = [goal];
    for (let i = 0; i < q.length; i++) for (const v of near[q[i]]) if (d[v] < 0) { d[v] = d[q[i]] + 1; q.push(v); }
    maps.set(goal, d);
    return d;
  }
  return { W, H, open, near, shelves, stations, cells, distTo, dist: (a, b) => distTo(b)[a] };
}

// ---- The orders -----------------------------------------------------------
// Random arrivals. A fifth of the shelves are popular and get about half the orders.
function orderStream(floor, seed) {
  const r = rng(seed), shelves = floor.shelves.slice();
  for (let i = shelves.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [shelves[i], shelves[j]] = [shelves[j], shelves[i]]; }
  const hot = Math.round(shelves.length / 5);
  let id = 0;
  const one = born => {
    const s = r() < 0.4 ? shelves[(r() * hot) | 0] : shelves[(r() * shelves.length) | 0];
    return { id: id++, shelf: s.cell, pick: s.pick, drop: floor.stations[(r() * floor.stations.length) | 0], born, robot: null, picked: null, done: null };
  };
  return {
    // `rate` is the average number of new orders per step (Poisson).
    next(born, rate) {
      const out = [], stop = Math.exp(-rate);
      for (let p = r(); p > stop; p *= r()) out.push(one(born));
      return out;
    },
    burst: (born, k) => Array.from({ length: k }, () => one(born)),
  };
}

// ---- Moving without crashing ----------------------------------------------
const goalOf = b => b.load ? b.load.drop : b.queue.length ? b.queue[0].pick : null;

const traffic = {
  // Priority Inheritance with Backtracking (Okumura et al., 2019/2022).
  // The robot that has waited longest moves first. If someone is in the way,
  // that robot is asked to step aside, and may ask the next one, and so on.
  aside(sim) {
    const { floor, robots, rand } = sim, taken = new Map(), at = new Map(), next = new Map();
    for (const b of robots) at.set(b.pos, b);
    const rank = b => (goalOf(b) === null ? -1e6 : sim.t - b.since) + b.id / 1000;
    const place = (b, asker) => {
      const goal = goalOf(b), d = floor.distTo(goal === null ? b.pos : goal);
      const options = [...floor.near[b.pos], b.pos].map(c => [c, d[c] + (at.has(c) && c !== b.pos ? 0.5 : 0) + rand() * 0.1]).sort((p, q) => p[1] - q[1]);
      for (const [c] of options) {
        if (taken.has(c) || (asker && c === asker.pos)) continue;
        taken.set(c, b); next.set(b, c);
        const other = at.get(c);
        if (other && other !== b && !next.has(other) && !place(other, b)) continue;
        return true;
      }
      taken.set(b.pos, b); next.set(b, b.pos);
      return false;
    };
    for (const b of [...robots].sort((p, q) => rank(q) - rank(p))) if (!next.has(b)) place(b, null);
    return next;
  },
  // Follow the shortest path and stop whenever another robot is in the way.
  wait(sim) {
    const { floor, robots } = sim, busy = new Set(robots.map(b => b.pos)), next = new Map();
    for (let i = 0; i < robots.length; i++) {
      const b = robots[(i + sim.t) % robots.length], goal = goalOf(b);
      next.set(b, b.pos);
      if (goal === null || goal === b.pos) continue;
      const d = floor.distTo(goal);
      const c = floor.near[b.pos].find(v => d[v] < d[b.pos] && !busy.has(v));
      if (c !== undefined) { busy.delete(b.pos); busy.add(c); next.set(b, c); }
    }
    return next;
  },
  // Robots pass through each other. Impossible, but it shows what crowding costs.
  ghost(sim) {
    const next = new Map();
    for (const b of sim.robots) {
      const goal = goalOf(b);
      if (goal === null || goal === b.pos) { next.set(b, b.pos); continue; }
      const d = sim.floor.distTo(goal);
      next.set(b, sim.floor.near[b.pos].find(v => d[v] < d[b.pos]));
    }
    return next;
  },
};

// ---- The clock ------------------------------------------------------------
class Sim {
  constructor({ floor = makeFloor(), robots = 12, assign, move = 'aside', seed = 1 }) {
    Object.assign(this, { floor, assign, move, t: 0, robots: [], out: [], open: [], done: [] });
    this.rand = rng(seed ^ 0x5bd1e995);
    this.steps = { empty: 0, loaded: 0 };
    const place = rng(seed + 77), cells = floor.cells.slice();
    for (let i = 0; i < robots; i++) {
      const pos = cells.splice((place() * cells.length) | 0, 1)[0];
      this.robots.push({ id: i, pos, prev: pos, queue: [], load: null, since: 0 });
    }
  }
  // `open` holds every order that nobody has picked up yet.
  add(orders) { this.open.push(...orders); }
  give(robot, order, at = robot.queue.length) {
    if (order.robot) this.release(order);
    robot.queue.splice(at, 0, order);
    order.robot = robot;
  }
  release(order) {
    const q = order.robot.queue;
    q.splice(q.indexOf(order), 1);
    order.robot = null;
  }
  step() {
    this.t++;
    const before = new Map(this.robots.map(b => [b, goalOf(b)]));
    this.assign(this);
    for (const b of this.robots) if (goalOf(b) !== before.get(b)) b.since = this.t;
    const next = traffic[this.move](this);
    for (const b of this.robots) {
      b.prev = b.pos; b.pos = next.get(b);
      if (b.pos !== b.prev) this.steps[b.load ? 'loaded' : 'empty']++;
      if (b.load) {
        if (b.pos === b.load.drop) { b.load.done = this.t; this.done.push(b.load); b.load = null; b.since = this.t; }
      } else if (b.queue.length && b.pos === b.queue[0].pick) {
        b.load = b.queue.shift(); b.load.picked = this.t; b.since = this.t;
        this.open.splice(this.open.indexOf(b.load), 1);
      }
    }
  }
  // A broken robot is taken off the floor. Its orders go back on the list,
  // and an item it was carrying has to be picked again.
  breakdown(robot) {
    for (const o of [...robot.queue]) this.release(o);
    if (robot.load) { const o = robot.load; o.picked = null; o.robot = null; robot.load = null; this.open.push(o); this.open.sort((a, b) => a.born - b.born || a.id - b.id); }
    this.robots.splice(this.robots.indexOf(robot), 1);
    this.out.push(robot);
  }
  repair() {
    const used = new Set(this.robots.map(b => b.pos));
    const pos = [...this.floor.cells].reverse().find(c => !used.has(c));
    if (!this.out.length || pos === undefined) return null;
    const b = this.out.shift();
    Object.assign(b, { pos, prev: pos, since: this.t });
    this.robots.push(b);
    return b;
  }
}

const api = { rng, makeFloor, orderStream, Sim, goalOf };
if (typeof module !== 'undefined') module.exports = api; else root.Warehouse = api;
})(typeof window === 'undefined' ? globalThis : window);

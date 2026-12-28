// Negotiation engine: scenarios, the turn-taking protocol, and the measures used to judge a deal.
// No dependencies; runs in a browser or Node.
//
// A scenario is several resources ("issues"), each cut into equal units, and two or more parties.
// A party's score for a deal is the sum of (its share of each issue x how much it cares about that issue),
// from 0 (gets nothing) to 1 (gets everything). With no deal it gets its fallback score instead.
const Engine = (() => {
  // Small seeded random generator, so every run can be repeated.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Every way to hand out `units` whole units among n parties.
  function splits(units, n) {
    if (n === 1) return [[units]];
    const out = [];
    for (let k = 0; k <= units; k++) for (const rest of splits(units - k, n - 1)) out.push([k, ...rest]);
    return out;
  }

  // Works out every possible deal and each party's score for it. A deal is an index into `deals`;
  // deals[d][issue][party] is a number of units.
  function build(scenario) {
    const { issues, units, parties } = scenario;
    const n = parties.length;
    const one = splits(units, n);
    let deals = [[]];
    for (let i = 0; i < issues.length; i++) deals = deals.flatMap(d => one.map(s => [...d, s]));
    const weights = parties.map(p => {
      const sum = p.weights.reduce((a, b) => a + b, 0);
      if (!(sum > 0)) throw new Error(`${p.name} must care about at least one issue`);
      return p.weights.map(w => w / sum);
    });
    const scores = weights.map((w, p) => Float64Array.from(deals, d => d.reduce((s, split, i) => s + w[i] * split[p] / units, 0)));
    return { ...scenario, n, deals, weights, scores, fallback: parties.map(p => p.fallback) };
  }

  // Deals where nobody can do better without someone else doing worse.
  function pareto(world) {
    const { scores, n } = world;
    const EPS = 1e-9;
    const total = d => scores.reduce((s, u) => s + u[d], 0);
    const order = Array.from(world.deals.keys()).sort((a, b) => total(b) - total(a));
    const front = [];
    for (const d of order) {
      const beaten = front.some(f => {
        let better = false;
        for (let p = 0; p < n; p++) {
          if (scores[p][f] < scores[p][d] - EPS) return false;
          if (scores[p][f] > scores[p][d] + EPS) better = true;
        }
        return better;
      });
      if (!beaten) front.push(d);
    }
    return front;
  }

  // The best total score, and the Nash bargaining solution: the deal with the largest product of gains over the fallbacks.
  function benchmarks(world) {
    let best = 0, nash = -1, nashValue = 0;
    for (let d = 0; d < world.deals.length; d++) {
      let sum = 0, product = 1, ok = true;
      for (let p = 0; p < world.n; p++) {
        const u = world.scores[p][d];
        sum += u;
        const gain = u - world.fallback[p];
        if (gain < 0) ok = false;
        product *= Math.max(0, gain);
      }
      if (sum > best) best = sum;
      if (ok && product > nashValue) { nashValue = product; nash = d; }
    }
    return { bestTotal: best, nash, nashValue };
  }

  // Alternating offers. On its turn a party accepts the offer on the table or replaces it with its own.
  // A deal is made when everyone except the proposer has accepted in a row. Out of turns means no deal.
  class Game {
    constructor(world, { rounds = 15, first = 0 } = {}) {
      Object.assign(this, { world, rounds, first, turn: 0, history: [], table: null, accepts: 0, done: false, deal: null });
    }
    get maxTurns() { return this.rounds * this.world.n; }
    get current() { return (this.first + this.turn) % this.world.n; }
    // How far through its own turns the current party is: 0 on its first, 1 on its last.
    get time() { return this.rounds === 1 ? 1 : Math.floor(this.turn / this.world.n) / (this.rounds - 1); }

    apply(action) {
      if (this.done) throw new Error('The negotiation is over');
      const party = this.current;
      if (action.accept) {
        if (this.table === null) throw new Error('There is no offer to accept');
        this.accepts++;
        this.history.push({ party, accept: true, deal: this.table });
        if (this.accepts === this.world.n - 1) { this.done = true; this.deal = this.table; }
      } else {
        if (!Number.isInteger(action.offer) || !this.world.deals[action.offer]) throw new Error('Not a possible deal');
        this.table = action.offer;
        this.accepts = 0;
        this.history.push({ party, accept: false, deal: action.offer });
      }
      this.turn++;
      if (this.turn >= this.maxTurns) this.done = true;
    }

    result() {
      const { world, deal } = this;
      const scores = world.scores.map((u, p) => deal === null ? world.fallback[p] : u[deal]);
      return { deal, scores, total: scores.reduce((a, b) => a + b, 0), turns: this.turn };
    }
  }

  // What one party is allowed to know: its own scores and fallback, never the others'.
  function view(world, party, random) {
    return {
      party, random, n: world.n, issues: world.issues, units: world.units, deals: world.deals,
      score: world.scores[party], weights: world.weights[party], fallback: world.fallback[party],
    };
  }

  // Plays a whole game. `makers` is one strategy maker per party.
  function play(world, makers, { rounds = 15, first = 0, seed = 1 } = {}) {
    const game = new Game(world, { rounds, first });
    const agents = makers.map((make, p) => make(view(world, p, rng(seed * 31 + p))));
    while (!game.done) game.apply(agents[game.current].act(game.time, game.table, game.history));
    return { ...game.result(), history: game.history, agents };
  }

  return { rng, splits, build, pareto, benchmarks, Game, view, play };
})();
if (typeof module !== 'undefined') module.exports = Engine;

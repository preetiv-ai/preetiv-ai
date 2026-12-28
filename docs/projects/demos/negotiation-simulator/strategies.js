// The negotiating strategies. Each maker gets one party's private view and returns an agent with
// act(time, table, history) -> { accept: true } or { offer: dealIndex }.
const Strategies = (() => {
  const EPS = 1e-9;

  // Any deal worth just about `target` to me, picked at random. It ignores what the others want.
  function anyDealWorth(me, target) {
    const near = [];
    let closest = -1;
    for (let d = 0; d < me.deals.length; d++) {
      const s = me.score[d];
      if (s < target - EPS) continue;
      if (s <= target + 0.04) near.push(d);
      if (closest < 0 || s < me.score[closest]) closest = d;
    }
    return near.length ? near[Math.floor(me.random() * near.length)] : closest;
  }

  // Shared shape: work out the score I hold out for now, accept anything at least that good, else make an offer worth it.
  function agent(me, target, pick = t => anyDealWorth(me, t)) {
    return {
      act(time, table, history) {
        const want = Math.min(1, Math.max(me.fallback, target(time, table, history)));
        if (table !== null && me.score[table] >= want - EPS) return { accept: true };
        return { offer: pick(want, history) };
      },
    };
  }

  // Slides from 1 down to the fallback as time runs out. Below 1, `speed` means hold firm then rush; above 1, give early.
  const slide = (me, speed) => time => 1 - (1 - me.fallback) * Math.pow(time, 1 / speed);

  // Guesses how much each other party cares about each issue from what it asks for:
  // the share it keeps for itself, averaged over its offers. Issues it gives away first count least.
  function guessWeights(me, history) {
    const sums = Array.from({ length: me.n }, () => me.issues.map(() => 0));
    const counts = Array(me.n).fill(0);
    for (const h of history) {
      if (h.accept) continue;
      counts[h.party]++;
      me.deals[h.deal].forEach((split, i) => { sums[h.party][i] += split[h.party] / me.units; });
    }
    return sums.map((row, p) => {
      if (!counts[p]) return row.map(() => 1 / row.length);
      const kept = row.map(s => (s / counts[p]) ** 3 + 0.001); // the cube sharpens small differences
      const total = kept.reduce((a, b) => a + b, 0);
      return kept.map(k => k / total);
    });
  }

  // Among deals worth at least `target` to me, the one the worst-off other party should like most.
  function kindestDealWorth(me, target, history) {
    const guess = guessWeights(me, history);
    let best = -1, bestValue = -1;
    for (let d = 0; d < me.deals.length; d++) {
      if (me.score[d] < target - EPS) continue;
      let worst = Infinity;
      for (let p = 0; p < me.n; p++) {
        if (p === me.party) continue;
        let s = 0;
        for (let i = 0; i < guess[p].length; i++) s += guess[p][i] * me.deals[d][i][p] / me.units;
        if (s < worst) worst = s;
      }
      if (worst > bestValue + EPS) { bestValue = worst; best = d; }
    }
    return best;
  }

  const list = [
    { id: 'hardliner', name: 'Hardliner', blurb: 'Asks for 80% of what it wants and never moves.',
      make: me => agent(me, () => 0.8) },
    { id: 'firm', name: 'Firm', blurb: 'Holds out, then gives way fast near the deadline.',
      make: me => agent(me, slide(me, 0.25)) },
    { id: 'steady', name: 'Steady', blurb: 'Gives a little ground every turn.',
      make: me => agent(me, slide(me, 1)) },
    { id: 'eager', name: 'Eager', blurb: 'Gives a lot of ground early to get a deal.',
      make: me => agent(me, slide(me, 3)) },
    { id: 'mirror', name: 'Mirror', blurb: 'Gives as much as the others have given so far, plus a little goodwill.',
      make: me => {
        const goodwill = 0.01;
        let turns = 0;
        return agent(me, (time, table, history) => {
          const offers = history.filter(h => !h.accept && h.party !== me.party).map(h => me.score[h.deal]);
          const given = offers.length ? Math.max(...offers) - offers[0] : 0;
          return 1 - given - goodwill * turns++;
        });
      } },
    { id: 'splitter', name: 'Even splitter', blurb: 'Offers an equal share of everything and accepts nothing worse.',
      make: me => {
        // The most even whole-unit split. Spare units, if any, go round the parties in turn.
        let spare = 0;
        const even = me.issues.map(() => {
          const split = Array(me.n).fill(Math.floor(me.units / me.n));
          for (let r = me.units % me.n; r > 0; r--) split[spare++ % me.n]++;
          return split.join();
        }).join('|');
        const deal = me.deals.findIndex(d => d.map(s => s.join()).join('|') === even);
        return agent(me, () => me.score[deal], () => deal);
      } },
    { id: 'learner', name: 'Learner', blurb: 'As firm as Firm, but works out what the others care about and trades.',
      make: me => {
        const a = agent(me, slide(me, 0.25), (want, history) => kindestDealWorth(me, want, history));
        a.guess = history => guessWeights(me, history);
        return a;
      } },
  ];
  const byId = Object.fromEntries(list.map(s => [s.id, s]));
  return { list, byId, guessWeights };
})();
if (typeof module !== 'undefined') module.exports = Strategies;

// The same rules and the same answers as tripsolver/solver.py, small enough for a web page. It searches city by city
// and remembers dead ends, so it always finishes. tests/test_page.py checks it against the Python solver.
const Solver = (() => {
  const LONGEST = 120;

  // rules: {total, stays: {city: days|null}, events: [{city, from, to, whole}], first, last, before: [[a, b]], direct}
  // can(a, b): whether there is a direct flight. Returns [{city, from, to}] or null.
  function solve(rules, can) {
    const cities = Object.keys(rules.stays), all = 2 ** cities.length - 1, horizon = rules.total ?? LONGEST;
    const index = Object.fromEntries(cities.map((c, i) => [c, i]));
    const events = cities.map(c => rules.events.filter(e => e.city === c));
    const needs = cities.map(c => rules.before.filter(p => p[1] === c).reduce((m, p) => m | 1 << index[p[0]], 0));
    const dead = new Set();

    const meets = (i, from, to) => events[i].every(e =>
      e.whole ? from <= e.from && to >= e.to : from <= e.to && to >= e.from);

    function visit(i, from, seen) {
      const city = cities[i], days = rules.stays[city], now = seen | 1 << i, done = now === all;
      if (needs[i] & ~seen || (rules.last === city) !== (done && !!rules.last)) return null;
      const key = `${now} ${i} ${from}`;
      if (dead.has(key)) return null;
      let shortest = from + (days ?? 1) - 1, longest = days ? shortest : horizon;
      if (done && rules.total) shortest = Math.max(shortest, rules.total);
      for (let to = shortest; to <= Math.min(longest, horizon); to++) {
        if (!meets(i, from, to)) continue;
        if (done) return [{ city, from, to }];
        for (let j = 0; j < cities.length; j++) {
          if (now & 1 << j || rules.direct !== false && !can(city, cities[j])) continue;
          const rest = visit(j, to, now);
          if (rest) return [{ city, from, to }, ...rest];
        }
      }
      dead.add(key);
      return null;
    }

    for (let i = 0; i < cities.length; i++) {
      if (rules.first && cities[i] !== rules.first) continue;
      const plan = visit(i, 1, 0);
      if (plan) return plan;
    }
    return null;
  }

  // Every rule that could be given up, as [words, the rules without it].
  function each(r) {
    const out = [];
    if (r.total) out.push([`the trip is ${r.total} days`, { ...r, total: null }]);
    for (const [c, d] of Object.entries(r.stays)) if (d) out.push([`${d} days in ${c}`, { ...r, stays: { ...r.stays, [c]: null } }]);
    for (const e of r.events) {
      const one = e.from === e.to;
      out.push([`${e.whole || one ? 'in' : 'some time in'} ${e.city} on ${one ? `day ${e.from}` : `days ${e.from} to ${e.to}`}`,
        { ...r, events: r.events.filter(x => x !== e) }]);
    }
    if (r.first) out.push([`start in ${r.first}`, { ...r, first: null }]);
    if (r.last) out.push([`finish in ${r.last}`, { ...r, last: null }]);
    for (const p of r.before) out.push([`${p[0]} before ${p[1]}`, { ...r, before: r.before.filter(x => x !== p) }]);
    if (r.direct !== false) out.push(['direct flights only', { ...r, direct: false }]);
    return out;
  }

  // rules: a smallest group that can't all be kept. fixes: rules that, given up alone, make a plan possible.
  function explain(rules, can) {
    const fixes = each(rules).filter(([, without]) => solve(without, can)).map(([words]) => words);
    const kept = [];
    let left = rules, next;
    while ((next = each(left).find(([words]) => !kept.includes(words)))) {
      if (solve(next[1], can)) kept.push(next[0]); else left = next[1];
    }
    return { rules: kept, fixes };
  }

  return { solve, explain, each };
})();
if (typeof module !== 'undefined') module.exports = Solver;

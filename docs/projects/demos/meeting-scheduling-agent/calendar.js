// People, their private calendars, and how much a meeting time bothers them.
// No dependencies; runs in a browser or Node.
//
// Time is a slot: a half hour of the working week on the organiser's clock. Slot 0 is Monday 00:00,
// slot 48 is Tuesday 00:00, up to Friday 23:30. `ahead` is how many hours a person's clock is ahead of the organiser's.
const Calendar = (() => {
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const PER_DAY = 48, SLOTS = PER_DAY * 5;
  const LIMIT = 100;        // more trouble than this and the person will not come
  const TROUBLE = { earlyOrLate: 30, lunch: 15, wrongHalf: 20, avoidDay: 25, backToBack: 10 };
  const ABSENT = 60;        // what it costs the group when an optional person misses the meeting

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

  const clock = half => {
    const h = Math.floor(half / 2) % 24, m = half % 2 ? ':30' : '';
    return `${h % 12 || 12}${m}${h < 12 ? 'am' : 'pm'}`;
  };
  // "Tuesday 2pm" on the clock of someone `ahead` hours ahead.
  function label(slot, ahead = 0, short = false) {
    const s = slot + ahead * 2, d = Math.floor(s / PER_DAY);
    const names = ['Sunday', ...DAYS, 'Saturday'];
    return `${short ? names[d + 1].slice(0, 3) : names[d + 1]} ${clock(((s % PER_DAY) + PER_DAY) % PER_DAY)}`;
  }

  const overlaps = (a, aLen, b, bLen) => a < b + bLen && b < a + aLen;

  // Where a person's own clock says the slot falls.
  function local(person, slot) {
    const s = slot + person.ahead * 2;
    return { day: Math.floor(s / PER_DAY), half: ((s % PER_DAY) + PER_DAY) % PER_DAY };
  }

  // Trouble (0 = ideal, Infinity = impossible) and the reasons, for a meeting of `len` half hours.
  // Only this person's own agent may call it.
  function trouble(person, slot, len) {
    const no = why => ({ cost: Infinity, why: [why], moves: [] });
    if (slot < 0 || slot % PER_DAY + len > PER_DAY || slot + len > SLOTS) return no('outside the week');
    const { day, half } = local(person, slot);
    if (day < 0 || day > 4) return no('weekend');
    let cost = 0;
    const why = [], moves = [];
    const add = (n, text) => { cost += n; why.push(text); };

    const outside = Math.max(0, person.from - half) + Math.max(0, half + len - person.to);
    if (outside > 4) return no('outside working hours');
    if (outside) add(outside * TROUBLE.earlyOrLate / 2, half < person.from ? 'early start' : 'late finish');

    for (const e of person.events) {
      if (!overlaps(slot, len, e.at, e.len)) continue;
      if (e.move == null) return no('busy');
      const to = newHome(person, e, slot, len);
      if (to === null) return no('busy');
      moves.push({ title: e.title, from: e.at, to });
      add(e.move, `must move ${e.title}`);
    }
    if (moves.length > 1 && moves.some((m, i) => moves.some((o, j) => i < j && Math.abs(m.to - o.to) < 4))) return no('busy');

    const p = person.prefs;
    if (p.lunch && overlaps(half, len, 24, 2)) add(TROUBLE.lunch, 'over lunch');
    if (p.half === 'morning' && half + len > 24) add(TROUBLE.wrongHalf, 'prefers mornings');
    if (p.half === 'afternoon' && half < 24) add(TROUBLE.wrongHalf, 'prefers afternoons');
    if (p.avoid.includes(day)) add(TROUBLE.avoidDay, `avoids ${DAYS[day]}s`);
    if (p.gaps && person.events.some(e => !moves.some(m => m.from === e.at) && (e.at + e.len === slot || slot + len === e.at))) add(TROUBLE.backToBack, 'back to back');
    return cost > LIMIT ? { cost: Infinity, why, moves } : { cost, why, moves };
  }

  // The nearest free place in the person's own working hours for an event that has to make way, or null.
  function newHome(person, event, slot, len) {
    let best = null;
    for (let s = 0; s + event.len <= SLOTS; s++) {
      const { day, half } = local(person, s);
      if (day < 0 || day > 4 || half < person.from || half + event.len > person.to) continue;
      if (overlaps(s, event.len, slot, len)) continue;
      if (person.events.some(e => e !== event && overlaps(s, event.len, e.at, e.len))) continue;
      if (best === null || Math.abs(s - event.at) < Math.abs(best - event.at)) best = s;
    }
    return best;
  }

  // Trouble at every slot of the week.
  const costs = (person, len) => Float64Array.from({ length: SLOTS }, (_, s) => trouble(person, s, len).cost);

  // Total trouble for the group at one slot; Infinity if someone who is needed cannot come.
  function groupCost(people, table, slot) {
    let sum = 0;
    people.forEach((p, i) => { const c = table[i][slot]; sum += c === Infinity && p.optional ? ABSENT : c; });
    return sum;
  }

  // The best slot if every calendar and preference were open to all. Used only to judge results.
  function best(people, table) {
    let slot = null, cost = Infinity;
    for (let s = 0; s < SLOTS; s++) { const c = groupCost(people, table, s); if (c < cost) { cost = c; slot = s; } }
    return { slot, cost };
  }

  // A random group. `busy` is the share of each working week already booked.
  function randomGroup(seed, { busy = 0.6, size, len } = {}) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
    const n = size ?? 3 + Math.floor(r() * 4);
    const people = Array.from({ length: n }, (_, i) => {
      const from = pick([16, 17, 18]);
      const person = {
        name: `Person ${i + 1}`, ahead: i === 0 ? 0 : pick([0, 0, 0, -2, -2, -5]), from, to: from + 17,
        optional: i > 1 && r() < 0.2, events: [],
        prefs: { half: pick([null, null, 'morning', 'afternoon']), avoid: r() < 0.3 ? [Math.floor(r() * 5)] : [], lunch: r() < 0.6, gaps: r() < 0.4 },
      };
      let left = Math.round(17 * 5 * busy * (0.75 + r() * 0.5));
      for (let tries = 0; left > 0 && tries < 400; tries++) {
        const l = Math.min(left, pick([1, 1, 2, 2, 2, 3, 4]));
        const at = Math.floor(r() * 5) * PER_DAY + from + Math.floor(r() * (18 - l)) - person.ahead * 2;
        if (at < 0 || at + l > SLOTS || person.events.some(e => overlaps(at, l, e.at, e.len))) continue;
        person.events.push({ at, len: l, title: 'an event', move: r() < 0.3 ? pick([15, 25, 40]) : null });
        left -= l;
      }
      return person;
    });
    return { people, len: len ?? pick([1, 2, 2]) };
  }

  return { DAYS, PER_DAY, SLOTS, LIMIT, ABSENT, TROUBLE, rng, clock, label, local, overlaps, trouble, costs, groupCost, best, randomGroup };
})();
if (typeof module !== 'undefined') module.exports = Calendar;

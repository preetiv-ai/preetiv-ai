// The negotiation. One agent speaks for each person and sees only that person's calendar.
// A scheduler runs the talks and sees only the messages. No dependencies.
const Agents = (() => {
  const C = typeof module !== 'undefined' ? require('./calendar.js') : Calendar;

  // How much trouble an agent puts up with, by round: picky at first, anything possible by the last.
  const limitAt = (round, rounds) => rounds === 1 ? C.LIMIT : 30 + (C.LIMIT - 30) * (round / (rounds - 1)) ** 1.5;

  // Speaks for one person. Replies "yes", "rather not" or "can't", and with the last two suggests another time.
  function personAgent(person, len, rounds, counters = true) {
    const cost = C.costs(person, len), suggested = new Set();
    return {
      reply(slot, round) {
        const limit = limitAt(round, rounds);
        if (cost[slot] <= limit) return { answer: 'yes' };
        const answer = cost[slot] === Infinity ? "can't" : 'rather not';
        if (!counters) return { answer };
        // Its easiest time not suggested before; between equals, the nearest to the time just proposed.
        let pick = null;
        for (let s = 0; s < C.SLOTS; s++) {
          if (cost[s] > limit || suggested.has(s)) continue;
          if (pick === null || cost[s] < cost[pick] || (cost[s] === cost[pick] && Math.abs(s - slot) < Math.abs(pick - slot))) pick = s;
        }
        if (pick !== null) suggested.add(pick);
        return { answer, suggest: pick };
      },
    };
  }

  // Runs the talks. It is told who is needed, the length, and the organiser's own choice of first slot. From each reply it
  // guesses how much trouble every other slot would be: near a "yes" or a suggestion, less; near a "no", more.
  // Its numbers, and those in limitAt, were tuned on groups 1 to 150, which the published comparison does not use.
  function schedulerAgent(people, len, { learn = true } = {}) {
    const n = people.length;
    const ruledOut = people.map(() => new Set());
    const heard = people.map(() => []);           // { slot, value }: 0 is easy, 1 is bad
    const asked = new Map();                      // slot -> round it was last proposed
    const WEIGHT = 0.15;                          // how much the opening guess counts against what it hears

    const near = (a, b) => {
      const hours = Math.abs(a % C.PER_DAY - b % C.PER_DAY) / 2;
      const sameDay = Math.floor(a / C.PER_DAY) === Math.floor(b / C.PER_DAY);
      return Math.exp(-((hours / 0.7) ** 2)) * (sameDay ? 1 : 0.35);
    };
    // Opening guess, from the time zone alone: trouble grows outside 9 to 5 on that person's clock.
    const opening = people.map(p => Float64Array.from({ length: C.SLOTS }, (_, s) => {
      const { day, half } = C.local(p, s);
      if (day < 0 || day > 4) return 5;
      return 0.4 + 0.25 * (Math.max(0, 18 - half) + Math.max(0, half + len - 34));
    }));
    const guess = (i, s) => {
      let top = WEIGHT * opening[i][s], bottom = WEIGHT;
      for (const h of heard[i]) {
        const w = near(h.slot, s) * (h.slot === s ? 10 : 1);
        top += w * h.value; bottom += w;
      }
      return top / bottom;
    };

    return {
      guess, ruledOut,
      hear(round, slot, replies) {
        asked.set(slot, round);
        replies.forEach((r, i) => {
          if (r.answer === "can't") ruledOut[i].add(slot);
          heard[i].push({ slot, value: r.answer === 'yes' ? 0.1 : r.answer === 'rather not' ? 0.4 : 1 });
          if (r.suggest != null) heard[i].push({ slot: r.suggest, value: 0 });
        });
      },
      next(round) {
        const open = s => people.every((p, i) => p.optional || !ruledOut[i].has(s));
        if (!learn) {
          // Without learning: put forward the suggestions it was given, in turn.
          for (let k = 0; ; k++) {
            let any = false;
            for (let i = 0; i < n; i++) {
              const list = heard[i].filter(h => h.value === 0);
              if (k >= list.length) continue;
              any = true;
              if (!asked.has(list[k].slot) && open(list[k].slot)) return list[k].slot;
            }
            if (!any) break;
          }
        }
        let pick = null, low = Infinity;
        for (let s = 0; s < C.SLOTS; s++) {
          if (!open(s)) continue;
          // A slot already turned down is worth another try only once people have loosened up.
          let sum = asked.has(s) ? 1.5 / (round - asked.get(s)) : 0;
          for (let i = 0; i < n; i++) sum += guess(i, s) * (people[i].optional ? 0.5 : 1);
          if (sum < low) { low = sum; pick = s; }
        }
        return pick;
      },
    };
  }

  // Plays the talks to the end. Agreement needs a "yes" from everyone; after two thirds of the rounds, only from those who are needed.
  function negotiate(people, len, { rounds = 20, learn = true, counters = true } = {}) {
    const agents = people.map(p => personAgent(p, len, rounds, counters));
    const scheduler = schedulerAgent(people, len, { learn });
    const log = [];
    for (let round = 0; round < rounds; round++) {
      const slot = scheduler.next(round);
      if (slot === null) break;
      const replies = agents.map(a => a.reply(slot, round));
      log.push({ slot, replies });
      const needed = i => !people[i].optional || round < Math.floor(rounds * 2 / 3);
      if (replies.every((r, i) => r.answer === 'yes' || !needed(i))) return { slot, log, scheduler };
      scheduler.hear(round, slot, replies);
    }
    return { slot: null, log, scheduler };
  }

  return { limitAt, personAgent, schedulerAgent, negotiate };
})();
if (typeof module !== 'undefined') module.exports = Agents;

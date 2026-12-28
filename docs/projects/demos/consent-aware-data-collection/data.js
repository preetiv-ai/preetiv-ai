// A made-up walking app. Every person, place, reading and choice here is generated.
export const FIELDS = {
  walk: { name: 'Walks', show: v => `${v.km} km in ${v.minutes} min` },
  place: { name: 'Start point', show: v => (v.x === undefined ? v.area : `${v.area}, map ref ${v.x} ${v.y}`), coarsen: v => ({ area: v.area }) },
  heart: { name: 'Heart rate', show: v => `${v} bpm` },
  sleep: { name: 'Sleep', show: v => `${v} hours` },
  mood: { name: 'Mood', show: v => `${v} out of 5` },
};

// Each purpose names the fields it wants and why. A field it doesn't list can't be switched on for it.
export const PURPOSES = {
  summary: {
    name: 'Your weekly summary', who: 'The app, shown only to you', version: 1,
    text: 'Show me my own walking week.',
    asks: { walk: { why: 'to add up your distance' }, place: { why: 'to name your usual start' }, heart: { why: 'to show your average' }, sleep: { why: 'to show your average' } },
  },
  research: {
    name: 'Walking and mood study', who: 'A university team', version: 1,
    text: 'Use my data in averages across at least 10 people.',
    asks: { walk: { why: 'to compare long and short walks' }, mood: { why: 'it is what the study measures' }, place: { why: 'to count areas covered', detail: 'coarse' } },
  },
  training: {
    name: 'Train the effort model', who: 'The app\'s data team', version: 1,
    text: 'Teach a model to predict heart rate on a walk.',
    asks: { walk: { why: 'distance and speed go in' }, sleep: { why: 'tiredness goes in' }, heart: { why: 'it is what the model predicts' } },
  },
  partner: {
    name: 'Share with an insurer', who: 'An outside company', version: 1, outside: true,
    text: 'Send my data to an insurer that offers rewards for walking.',
    asks: { walk: { why: 'to work out rewards' }, heart: { why: 'to "personalise offers"' } },
  },
};

export const CONFIG = { fields: FIELDS, purposes: PURPOSES };
export const AREAS = ['Harbour', 'Hilltop', 'Mill Creek', 'Eastbank'];

export function random(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
  };
}

// The same person and day always give the same reading.
export function reading(person, day) {
  const self = random(person * 7919 + 13), r = random(person * 7919 + day * 104729 + 1);
  const home = Math.floor(self() * AREAS.length), fitness = self() * 16 - 8;
  const wobble = () => r() + r() + r() - 1.5;
  const km = +(2 + r() * 6).toFixed(1), speed = 4.2 + r() * 1.8, sleep = +(7.2 + wobble() * 1.4).toFixed(1);
  return {
    walk: { km, minutes: Math.round(km / speed * 60) },
    place: { area: AREAS[home], x: 100 + home * 200 + Math.floor(r() * 40), y: 300 + Math.floor(r() * 40) },
    heart: Math.round(62 + 11 * speed + 1.2 * km - 2 * (sleep - 7) + fitness + wobble() * 5),
    sleep,
    mood: Math.max(1, Math.min(5, Math.round(2.6 + km * 0.2 + wobble() * 1.2))),
  };
}

// How likely the made-up people are to say yes. Guesses, not survey results.
export const YES = { summary: 0.9, research: 0.6, training: 0.5, partner: 0.2 };

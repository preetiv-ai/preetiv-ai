// Fills the app with made-up people, and compares four ways of handling the same choices.
import { ConsentStore } from './engine.js';
import { CONFIG, PURPOSES, YES, random, reading } from './data.js';

const PAIRS = Object.entries(PURPOSES).flatMap(([p, w]) => Object.keys(w.asks).map(f => [p, f]));
// People tend to say yes or no to a purpose as a whole, then sometimes leave one field out.
function choices(r) {
  const likes = Object.fromEntries(Object.keys(PURPOSES).map(p => [p, r() < YES[p]]));
  return PAIRS.filter(([p]) => r() < 0.85 && likes[p]);
}
const detailFor = (r, field) => (field === 'place' && r() < 0.5 ? 'coarse' : 'exact');

// Others who use the app. Person 0 is the viewer, who starts with nothing switched on.
export function startApp(people = 60, days = 14) {
  const store = new ConsentStore(CONFIG);
  store.join('0');
  for (let i = 1; i < people; i++) {
    const r = random(i * 31);
    store.join(String(i));
    for (const [p, f] of choices(r)) store.grant(String(i), p, f, { days: 365, detail: detailFor(r, f) });
  }
  for (let d = 0; d < days; d++) oneDay(store);
  return store;
}

export function oneDay(store) {
  const ended = store.nextDay();
  store.confirmDeleted(c => store.today - c.asked >= 2); // the insurer answers after two days
  for (const id of Object.keys(store.people)) store.collect(id, reading(Number(id), store.today));
  return ended;
}

// The same people make the same choices and changes of mind under each design.
// A "use" is one value that one purpose can still draw on at the end.
export function compare({ people = 200, days = 60, seed = 1 } = {}) {
  const store = new ConsentStore(CONFIG);
  const everLive = new Map(); // person|purpose|field|day -> agreed on the day it was collected
  for (let i = 0; i < people; i++) {
    const r = random(seed * 1000 + i);
    store.join(String(i));
    for (const [p, f] of choices(r)) store.grant(String(i), p, f, { days: 365, detail: detailFor(r, f) });
  }
  const r = random(seed * 77);
  for (let d = 0; d < days; d++) {
    oneDay(store);
    for (const [id, p] of Object.entries(store.people)) {
      for (const g of Object.values(p.grants)) everLive.set(`${id}|${g.purpose}|${g.field}|${store.today}`, g.purpose);
      if (r() < 0.01) { // about one person in a hundred changes their mind each day
        const on = Object.values(p.grants);
        if (on.length) store.withdraw(id, { purpose: on[Math.floor(r() * on.length)].purpose });
      }
    }
  }
  const allowed = new Set();
  for (const [id, p] of Object.entries(store.people)) {
    for (const v of p.values) for (const purpose of Object.keys(v.uses)) allowed.add(`${id}|${purpose}|${v.field}|${v.day}`);
  }
  const tally = (name, uses) => {
    const bad = uses.filter(u => !allowed.has(u)).length;
    return { name, uses: uses.length, notAgreed: bad, share: uses.length ? bad / uses.length : 0 };
  };
  const agreedOnce = [...everLive.keys()];
  const joined = new Set(agreedOnce.map(k => k.split('|')[0]));
  const everything = [...joined].flatMap(id => PAIRS.flatMap(([p, f]) => Array.from({ length: days }, (_, d) => `${id}|${p}|${f}|${d + 1}`)));
  const copied = new Set(['training', 'partner']); // a trained model and an outside company keep what they were given
  return {
    people, days,
    designs: [
      tally('One "accept all" button', everything),
      tally('Separate switches, checked only when collecting', agreedOnce),
      tally('Also checked at each use, but the model and insurer are never told', agreedOnce.filter(k => allowed.has(k) || copied.has(everLive.get(k)))),
      tally('This app', [...allowed]),
    ],
    outsideUnconfirmed: store.copies.filter(c => c.status === 'asked').length,
  };
}

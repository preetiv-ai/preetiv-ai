// What each purpose makes from the data. Every function goes through store.read, so none can skip the check.
const mean = a => a.reduce((t, x) => t + x, 0) / a.length;
const pick = (rows, f) => rows.map(r => r[f]).filter(v => v !== undefined);

export function weekly(store, id) {
  const rows = store.read('summary', id).filter(r => r.day > store.today - 7);
  const walks = pick(rows, 'walk'), heart = pick(rows, 'heart'), sleep = pick(rows, 'sleep'), places = pick(rows, 'place');
  return {
    km: walks.length ? walks.reduce((t, w) => t + w.km, 0) : null,
    heart: heart.length ? mean(heart) : null,
    sleep: sleep.length ? mean(sleep) : null,
    place: places.length ? places.at(-1).area : null,
  };
}

export function study(store) {
  const rows = store.read('research').filter(r => r.walk && r.mood !== undefined);
  const side = test => {
    const part = rows.filter(test), people = new Set(part.map(r => r.person)).size;
    return people < 10 ? null : mean(part.map(r => r.mood));
  };
  return { people: new Set(rows.map(r => r.person)).size, short: side(r => r.walk.km < 5), long: side(r => r.walk.km >= 5) };
}

export function outside(store, id) {
  const count = { held: 0, asked: 0, confirmed: 0 };
  for (const c of store.copies) if (c.person === id) count[c.status]++;
  return count;
}

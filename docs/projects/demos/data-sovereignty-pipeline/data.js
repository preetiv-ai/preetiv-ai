// Everything here is made up: the communities, places, people, readings and rules.
// The names are deliberately not those of any real people, tribe or iwi.

export const communities = {
  heron: { name: 'Heron Bay', contact: 'data@heron-bay.example', areas: ['North Spit', 'Heron Flats'] },
  stone: { name: 'Stonefield', contact: 'guardians@stonefield.example', areas: ['Upper Terrace', 'Mill Bend'] },
  reeds: { name: 'Tall Reeds', contact: 'council@tall-reeds.example', areas: ['Lagoon Edge', 'Long Marsh'] },
};

export const datasets = {
  water: { name: 'Water tests', what: 'E. coli per 100 ml', countBy: 'year' },
  gathering: { name: 'Food gathering places', what: 'what is gathered', countBy: 'year' },
  health: { name: 'Household health survey', what: 'anyone in the home with asthma', countBy: 'value' },
  protected: { name: 'Protected places', what: 'kind of place', countBy: 'year' },
};

export const people = {
  'heron-member': { name: 'Heron Bay member', community: 'heron', roleAccess: ['water', 'gathering'] },
  'heron-guardian': { name: 'Heron Bay guardian', community: 'heron', guardian: true, roleAccess: ['water', 'gathering'] },
  'stone-guardian': { name: 'Stonefield guardian', community: 'stone', guardian: true, roleAccess: ['water', 'gathering'] },
  'reeds-guardian': { name: 'Tall Reeds guardian', community: 'reeds', guardian: true, roleAccess: ['water', 'gathering'] },
  university: { name: 'University researcher', roleAccess: ['water', 'gathering', 'health', 'protected'] },
  council: { name: 'Council planner', roleAccess: ['water', 'gathering', 'protected'] },
  company: { name: 'AI company', roleAccess: ['water', 'gathering'] },
  admin: { name: 'System administrator', roleAccess: ['water', 'gathering', 'health', 'protected'] },
};

const rule = (planning, environment, research, training, commercial, more) => ({
  version: 1, purposes: { planning, environment, research, training, commercial },
  insiders: 'members', location: 'area', names: 'insiders', countsOnly: false, minGroup: 5,
  closedMonths: [], giveBack: false, secret: false, months: 12, ...more,
});

export const rules = {
  heron: {
    water: rule('yes', 'yes', 'yes', 'yes', 'ask', { location: 'exact' }),
    gathering: rule('ask', 'ask', 'ask', 'no', 'no', { giveBack: true, months: 6 }),
    health: rule('ask', 'no', 'ask', 'no', 'no', { insiders: 'guardians', names: 'never', countsOnly: true, giveBack: true, minGroup: 8 }),
    protected: rule('no', 'ask', 'no', 'no', 'no', { insiders: 'guardians', location: 'hidden', secret: true }),
  },
  stone: {
    water: rule('yes', 'yes', 'yes', 'ask', 'no', { giveBack: true }),
    gathering: rule('ask', 'yes', 'yes', 'no', 'no', { giveBack: true, closedMonths: [9, 10, 11] }),
    health: rule('yes', 'no', 'yes', 'no', 'no', { insiders: 'guardians', names: 'never', countsOnly: true, giveBack: true }),
    protected: rule('no', 'no', 'no', 'no', 'no', { insiders: 'guardians', location: 'hidden', secret: true }),
  },
  reeds: {
    water: rule('yes', 'yes', 'ask', 'no', 'no'),
    gathering: rule('no', 'ask', 'no', 'no', 'no', { insiders: 'guardians', location: 'hidden' }),
    health: rule('ask', 'no', 'no', 'no', 'no', { insiders: 'guardians', names: 'never', countsOnly: true, minGroup: 10 }),
    protected: rule('no', 'ask', 'no', 'no', 'no', { insiders: 'guardians', location: 'hidden', secret: true }),
  },
};

// Same records every time.
function random(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
  };
}

function makeRecords() {
  const rnd = random(104), pick = a => a[Math.floor(rnd() * a.length)];
  const ids = Object.keys(communities);
  const sizes = { water: 72, gathering: 54, health: 84, protected: 24 };
  const values = {
    water: () => Math.round(10 ** (1 + rnd() * 1.9)),
    gathering: () => pick(['shellfish', 'eels', 'berries', 'reeds']),
    health: () => rnd() < 0.35 ? 'yes' : 'no',
    protected: () => pick(['burial ground', 'spring', 'meeting site']),
  };
  const notes = { water: 'below the footbridge', gathering: 'past the old gate, ask the family first', health: 'lives next to the school', protected: 'do not mark on public maps' };
  const out = [];
  for (const [dataset, n] of Object.entries(sizes)) {
    for (let i = 0; i < n; i++) {
      const c = ids[i % 3], area = pick(communities[c].areas);
      // Every ninth water test and gathering place is on a boundary and belongs to two communities.
      const shared = (dataset === 'water' || dataset === 'gathering') && i % 9 === 4;
      out.push({
        id: `${dataset}-${i + 1}`, dataset, communities: shared ? [c, ids[(i + 1) % 3]] : [c], area,
        lat: +(10 + ids.indexOf(c) * 0.2 + rnd() * 0.1).toFixed(5), lon: +(-140 + rnd() * 0.3).toFixed(5),
        date: `${pick([2024, 2025])}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}`,
        value: values[dataset](), person: `Person ${1 + Math.floor(rnd() * 60)}`, note: notes[dataset],
        source: `${communities[c].name} field team`, consent: `${c.toUpperCase()}-${dataset}-2024`,
      });
    }
  }
  return out;
}

// Older records that arrive without the labels the pipeline needs.
const unlabelled = [
  { id: 'old-1', dataset: 'water', communities: [], area: 'Mill Bend', date: '1998-03-02', value: 40, source: 'Regional archive' },
  { id: 'old-2', dataset: 'gathering', communities: ['stone'], area: 'Upper Terrace', date: '2003-07-19', value: 'eels', source: 'University thesis' },
  { id: 'old-3', dataset: 'protected', communities: ['far-hills'], area: null, date: '1987-01-05', value: 'spring', source: 'Survey map', consent: 'unknown-1987' },
];

export const seed = () => ({ communities, datasets, people, rules, records: [...makeRecords(), ...unlabelled], today: '2026-03-02' });

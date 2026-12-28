// The whole pipeline: intake, decision, release, log, withdrawal.
// State is plain JSON, so it can be saved to a file or kept in a browser.
import { sha256 } from './sha256.js';

export const PURPOSES = {
  planning: 'Community planning',
  environment: 'Environmental management',
  research: 'Research paper',
  training: 'Train an AI model',
  commercial: 'Commercial product',
};

// Why a record was held back, and the CARE sub-principle the rule comes from.
export const REASONS = {
  'no-rules': { care: 'A1', text: 'the community has set no rules for this data, so nobody has agreed to anything' },
  withdrawn: { care: 'A2', text: 'consent was withdrawn' },
  closed: { care: 'A1', text: 'the community closes this data to outsiders at this time of year' },
  overdue: { care: 'R1', text: 'an earlier report back to the community is overdue' },
  purpose: { care: 'E3', text: 'the community has said no to this purpose' },
  'give-back': { care: 'C3', text: 'the community requires a promise to report results back' },
  'counts-only': { care: 'E1', text: 'the community shares counts of this data, never single records' },
  ask: { care: 'A2', text: 'the community decides this purpose case by case' },
  guardians: { care: 'A1', text: 'inside the community, only its guardians may see this' },
};

const STRENGTH = { yes: 0, ask: 1, no: 2 };
const LOCATION = { exact: 0, area: 1, hidden: 2 };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function addMonths(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12), month = total % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

// ---------- Intake ----------

// A record gets in only with the labels the later steps rely on.
export function intakeProblems(state, rec) {
  const problems = [];
  if (!has(state.datasets, rec.dataset)) problems.push('unknown dataset');
  if (!Array.isArray(rec.communities) || !rec.communities.length) problems.push('no community named');
  else {
    const unknown = rec.communities.filter(c => !has(state.communities, c));
    if (unknown.length) problems.push(`community not registered: ${unknown.join(', ')}`);
    else if (has(state.datasets, rec.dataset) && rec.communities.some(c => !state.rules[c]?.[rec.dataset])) {
      problems.push('community has not set rules for this dataset');
    }
  }
  if (!rec.source) problems.push('no source');
  if (!rec.consent) problems.push('no consent reference');
  if (!/^\d{4}-\d\d-\d\d$/.test(rec.date ?? '')) problems.push('no collection date');
  return problems;
}

export function createState({ communities, datasets, people, rules, records, today }) {
  const state = structuredClone({
    today, communities, datasets, people, rules,
    records: [], held: [], approvals: [], pending: [], releases: [], products: [],
    logs: Object.fromEntries(Object.keys(communities).map(c => [c, []])), next: 1,
  });
  ingest(state, records);
  return state;
}

export function ingest(state, records) {
  for (const rec of records) {
    const problems = intakeProblems(state, rec);
    if (state.records.some(r => r.id === rec.id)) problems.push('id already used');
    if (problems.length) state.held.push({ record: structuredClone(rec), problems });
    else state.records.push({ ...structuredClone(rec), withdrawn: false });
  }
}

// ---------- Decision ----------

const personOf = (state, id) => {
  if (!has(state.people, id)) throw new Error(`Unknown requester: ${id}`);
  return state.people[id];
};

const activeApproval = (state, req, community, rule) => state.approvals.some(a =>
  a.community === community && a.who === req.who && a.dataset === req.dataset &&
  a.purpose === req.purpose && a.shape === req.shape &&
  a.version === rule.version && a.until >= state.today);

export const overdue = (state, who, community) => state.releases.some(r =>
  r.who === who && r.owes.some(o => o.community === community && !o.done && o.due < state.today));

// One community's answer for one record.
function answer(state, req, person, community, dataset) {
  const rule = state.rules[community]?.[dataset];
  if (!rule) return { effect: 'no', why: 'no-rules', location: 'hidden', named: false, minGroup: Infinity };
  const insider = person.community === community && req.purpose === 'planning';
  const out = {
    community, insider,
    location: insider ? 'exact' : rule.location,
    named: rule.names === 'outsiders' || (rule.names === 'insiders' && insider),
    minGroup: rule.minGroup,
  };
  const say = (effect, why) => ({ ...out, effect, why });
  if (insider) {
    return rule.insiders === 'members' || person.guardian ? say('yes') : say('no', 'guardians');
  }
  if (rule.closedMonths.includes(Number(state.today.slice(5, 7)))) return say('no', 'closed');
  if (overdue(state, req.who, community)) return say('no', 'overdue');
  const purpose = rule.purposes[req.purpose] ?? 'ask'; // silence is not consent
  if (purpose !== 'yes' && purpose !== 'ask') return say('no', 'purpose');
  if (rule.countsOnly && req.shape === 'records') return say('no', 'counts-only');
  if (rule.giveBack && !req.giveBack) return say('no', 'give-back');
  if (purpose === 'ask' && !activeApproval(state, req, community, rule)) return say('ask', 'ask');
  return say('yes');
}

// The strictest community wins on every point.
export function decideRecord(state, req, rec) {
  const person = personOf(state, req.who);
  if (rec.withdrawn) return { effect: 'no', by: [{ effect: 'no', why: 'withdrawn' }], location: 'hidden', named: false, minGroup: Infinity };
  let by = rec.communities.map(c => answer(state, req, person, c, rec.dataset));
  // A community can always use its own data for its own planning, even when it shares the record.
  const own = by.filter(a => a.insider);
  if (own.length) by = own;
  const strictest = (key, scale) => by.reduce((worst, a) => scale[a[key]] > scale[worst] ? a[key] : worst, by[0][key]);
  return {
    by,
    effect: strictest('effect', STRENGTH),
    location: strictest('location', LOCATION),
    named: by.every(a => a.named),
    minGroup: Math.max(...by.map(a => a.minGroup)),
  };
}

export function checkRequest(state, req) {
  personOf(state, req.who);
  if (!has(PURPOSES, req.purpose)) throw new Error(`Unknown purpose: ${req.purpose}`);
  if (req.shape !== 'records' && req.shape !== 'counts') throw new Error(`Unknown shape: ${req.shape}`);
}

export function decide(state, req) {
  checkRequest(state, req);
  const items = state.records.filter(r => r.dataset === req.dataset)
    .map(rec => ({ rec, ...decideRecord(state, req, rec) }));
  const allowed = items.filter(i => i.effect === 'yes');
  const built = req.shape === 'counts' ? buildCounts(state, req, allowed) : buildRows(allowed);
  const used = new Set(built.used);
  for (const i of items) {
    i.lane = i.effect !== 'yes' ? i.effect
      : !used.has(i.rec.id) ? 'small'
      : req.shape === 'counts' ? 'counted'
      : i.location === 'exact' && i.named ? 'full' : 'reduced';
  }
  return { items, rows: built.rows, used: built.used };
}

// ---------- What leaves the pipeline ----------

// Fields are copied one by one. A field added to the records later stays inside until someone adds it here.
function buildRows(allowed) {
  const rows = allowed.map(({ rec, location, named }) => {
    const full = location === 'exact' && named;
    const row = { area: location === 'hidden' ? null : rec.area, date: full ? rec.date : rec.date.slice(0, 4), value: rec.value };
    if (location === 'exact') Object.assign(row, { lat: rec.lat, lon: rec.lon });
    if (named) row.person = rec.person;
    if (full && rec.note) row.note = rec.note; // free text can name a place or a person
    return row;
  });
  // Sorted by what is visible, so the original order gives nothing away.
  rows.sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
  return { rows, used: allowed.map(i => i.rec.id) };
}

function buildCounts(state, req, allowed) {
  const cells = new Map();
  for (const i of allowed) {
    const cell = { area: i.location === 'hidden' ? null : i.rec.area };
    if (state.datasets[req.dataset].countBy === 'value') cell.value = i.rec.value;
    else cell.year = i.rec.date.slice(0, 4);
    const key = JSON.stringify(cell);
    if (!cells.has(key)) cells.set(key, { cell, ids: [], min: 0 });
    const c = cells.get(key);
    c.ids.push(i.rec.id);
    c.min = Math.max(c.min, i.minGroup);
  }
  const kept = [...cells.values()].filter(c => c.ids.length >= c.min);
  return {
    rows: kept.map(c => ({ ...c.cell, count: c.ids.length }))
      .sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1),
    used: kept.flatMap(c => c.ids),
  };
}

// What the requester is told. A dataset whose existence is private looks the same as one that does not exist.
export function reply(state, req, decision) {
  const reasons = new Map();
  for (const i of decision.items) {
    for (const a of i.by) {
      if (a.effect === 'yes' || a.why === 'withdrawn' || !a.community) continue;
      if (state.rules[a.community][req.dataset].secret) continue;
      if (i.by.some(b => b.community && state.rules[b.community][req.dataset].secret)) continue;
      reasons.set(`${a.community}|${a.why}`, { community: a.community, why: a.why, contact: state.communities[a.community].contact });
    }
  }
  return {
    rows: decision.rows,
    reasons: [...reasons.values()],
    note: 'This may not be everything. Communities can keep records private, and small counts are left out.',
  };
}

// ---------- Acting on a request ----------

export function submit(state, req) {
  req = { who: req.who, dataset: req.dataset, purpose: req.purpose, shape: req.shape, giveBack: !!req.giveBack };
  const decision = decide(state, req);
  const answerTo = reply(state, req, decision);
  const used = new Set(decision.used);
  const touched = Object.keys(state.communities).filter(c => decision.items.some(i => i.rec.communities.includes(c)));
  let release = null;

  if (decision.used.length) {
    const owners = touched.filter(c => decision.items.some(i => used.has(i.rec.id) && i.rec.communities.includes(c)));
    const outside = owners.filter(c => decision.items.some(i => used.has(i.rec.id) && i.by.some(a => a.community === c && !a.insider)));
    const months = Math.min(...owners.map(c => state.rules[c][req.dataset].months));
    release = {
      id: `R${state.next++}`, ...req, date: state.today, until: addMonths(state.today, months),
      recordIds: decision.used, communities: owners, recalled: null,
      owes: outside.filter(c => state.rules[c][req.dataset].giveBack).map(c => ({ community: c, due: addMonths(state.today, months), done: false })),
    };
    state.releases.push(release);
    answerTo.notice = {
      release: release.id, purpose: req.purpose, until: release.until,
      communities: owners.map(c => state.communities[c].name),
      contacts: owners.map(c => state.communities[c].contact),
      terms: 'For the named purpose only. Do not pass on. Stop using it when the date passes or a recall arrives.',
    };
  }

  for (const c of touched) {
    const mine = decision.items.filter(i => i.rec.communities.includes(c));
    const waiting = mine.some(i => i.by.some(a => a.community === c && a.effect === 'ask'));
    if (waiting && !state.pending.some(p => p.community === c && p.who === req.who && p.dataset === req.dataset && p.purpose === req.purpose && p.shape === req.shape)) {
      state.pending.push({ id: `Q${state.next++}`, community: c, ...req, date: state.today });
    }
    log(state, c, 'request', {
      who: req.who, dataset: req.dataset, purpose: req.purpose, shape: req.shape,
      release: mine.some(i => used.has(i.rec.id)) ? release.id : null,
      released: mine.filter(i => used.has(i.rec.id)).length, of: mine.length,
    });
  }
  return { decision, reply: answerTo, release };
}

// Only a community's own guardian can speak for it. There is no administrator override.
function guardianOf(state, who, community) {
  const p = personOf(state, who);
  if (!p.guardian || p.community !== community) throw new Error(`${p.name} can't decide for ${state.communities[community]?.name ?? community}`);
}

export function resolve(state, who, pendingId, yes) {
  const p = state.pending.find(x => x.id === pendingId);
  if (!p) throw new Error('No such request');
  guardianOf(state, who, p.community);
  state.pending = state.pending.filter(x => x !== p);
  const rule = state.rules[p.community][p.dataset];
  if (yes) {
    state.approvals.push({ community: p.community, who: p.who, dataset: p.dataset, purpose: p.purpose, shape: p.shape,
      version: rule.version, until: addMonths(state.today, rule.months) });
  }
  log(state, p.community, yes ? 'approved' : 'declined', { by: who, who: p.who, dataset: p.dataset, purpose: p.purpose, shape: p.shape });
}

// Changing a rule cancels approvals given under the old one, and recalls data released for a purpose now refused.
export function setRule(state, who, community, dataset, change) {
  guardianOf(state, who, community);
  const old = state.rules[community][dataset];
  const allowed = Object.keys(old).filter(k => k !== 'version');
  const odd = Object.keys(change).filter(k => !allowed.includes(k));
  if (odd.length) throw new Error(`Unknown rule: ${odd.join(', ')}`);
  const next = { ...old, ...structuredClone(change), version: old.version + 1 };
  state.rules[community][dataset] = next;
  log(state, community, 'rule changed', { by: who, dataset, change });
  return recall(state, r => r.dataset === dataset && r.communities.includes(community) &&
    !(state.people[r.who].community === community && r.purpose === 'planning') &&
    next.purposes[r.purpose] === 'no', 'purpose no longer allowed');
}

// A community can withdraw any of its records. A person can withdraw their own, whatever the community says.
export function withdraw(state, by, recordIds) {
  const recs = recordIds.map(id => state.records.find(r => r.id === id));
  if (recs.some(r => !r)) throw new Error('No such record');
  if (by.person) {
    if (recs.some(r => r.person !== by.person)) throw new Error('A person can withdraw only their own records');
  } else for (const r of recs) {
    const c = personOf(state, by.guardian).community;
    if (!r.communities.includes(c)) throw new Error('That record belongs to another community');
    guardianOf(state, by.guardian, c);
  }
  const ids = new Set(recordIds);
  for (const r of recs) r.withdrawn = true;
  for (const c of new Set(recs.flatMap(r => r.communities))) {
    log(state, c, 'withdrawn', { by: by.person ? 'the person concerned' : by.guardian, records: recs.filter(r => r.communities.includes(c)).length });
  }
  return recall(state, r => r.recordIds.some(id => ids.has(id)), 'consent withdrawn');
}

// ---------- What was made from the data ----------

// A model or dataset made from a release keeps that release's purpose and end date.
export function registerProduct(state, { name, from }) {
  const inputs = from.map(id => find(state, id));
  const stopped = inputs.find(i => i.recalled || i.until < state.today);
  if (stopped) throw new Error(`${stopped.id} can no longer be used`);
  const purposes = [...new Set(inputs.flatMap(i => i.purposes ?? [i.purpose]))];
  const product = {
    id: `P${state.next++}`, name, from, date: state.today,
    // Inputs given for different purposes share none, so the product can be used for nothing.
    purposes: purposes.filter(p => inputs.every(i => (i.purposes ?? [i.purpose]).includes(p))),
    until: inputs.map(i => i.until).sort()[0],
    communities: [...new Set(inputs.flatMap(i => i.communities))], recalled: null,
  };
  state.products.push(product);
  for (const c of product.communities) log(state, c, 'made from your data', { product: product.id, name, from });
  return product;
}

export const canUse = (state, id, purpose) => {
  const x = find(state, id);
  return !x.recalled && x.until >= state.today && (x.purposes ?? [x.purpose]).includes(purpose);
};

function find(state, id) {
  const x = state.releases.find(r => r.id === id) ?? state.products.find(p => p.id === id);
  if (!x) throw new Error(`Nothing called ${id}`);
  return x;
}

function recall(state, test, why) {
  const hit = state.releases.filter(r => !r.recalled && test(r));
  const ids = new Set(hit.map(r => r.id));
  // Products are stored in the order they were made, so one pass follows chains of any length.
  for (const p of state.products) if (!p.recalled && p.from.some(f => ids.has(f))) { ids.add(p.id); hit.push(p); }
  for (const x of hit) {
    x.recalled = { date: state.today, why };
    for (const c of x.communities) log(state, c, 'recalled', { item: x.id, why });
  }
  return hit;
}

export function reportBack(state, releaseId, community) {
  const owed = find(state, releaseId).owes?.find(o => o.community === community);
  if (!owed) throw new Error('No report is owed');
  owed.done = true;
  log(state, community, 'report received', { release: releaseId });
}

// ---------- Log ----------

// Each community has its own log. Every line includes the hash of the line before it.
function log(state, community, event, detail) {
  const chain = state.logs[community];
  const line = { n: chain.length + 1, date: state.today, event, detail: structuredClone(detail), prev: chain.at(-1)?.hash ?? '' };
  chain.push({ ...line, hash: hashLine(line) });
}

const hashLine = ({ n, date, event, detail, prev }) => sha256(JSON.stringify([n, date, event, detail, prev]));

// Returns the number of the first bad line, or 0. `receipt` is the last hash the community wrote down
// itself: with it, a log that someone rewrote from the start or cut short is also caught.
export function verifyLog(chain, receipt) {
  let prev = '';
  for (let i = 0; i < chain.length; i++) {
    const line = chain[i];
    if (line.n !== i + 1 || line.prev !== prev || line.hash !== hashLine(line)) return i + 1;
    prev = line.hash;
  }
  if (receipt && chain[receipt.n - 1]?.hash !== receipt.hash) return Math.min(receipt.n, chain.length + 1);
  return 0;
}

export const receiptFor = chain => ({ n: chain.length, hash: chain.at(-1)?.hash ?? '' });

// ---------- For comparison: ordinary role-based access ----------

// Asks one question, "may this role open this dataset?", then hands over whole records.
export function roleBased(state, req) {
  const ok = personOf(state, req.who).roleAccess.includes(req.dataset);
  return ok ? state.records.filter(r => r.dataset === req.dataset) : [];
}

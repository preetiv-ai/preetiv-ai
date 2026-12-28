// Consent checked at three points: when a value is collected, each time it is used, and when consent ends.
// Knows nothing about walking. Purposes, fields and wording come from the config (see data.js).
import { sha256 } from './sha256.js';

const DETAIL = { coarse: 0, exact: 1 };
const lower = (a, b) => (DETAIL[a] <= DETAIL[b] ? a : b);
const has = (o, k) => Object.hasOwn(o, k);
const key = (purpose, field) => `${purpose}.${field}`;

export class ConsentStore {
  constructor(config, today = 0) {
    this.fields = config.fields;
    this.purposes = structuredClone(config.purposes); // wording can change later
    this.today = today;
    this.people = {}; // id -> { grants, values, history }
    this.copies = []; // values handed to someone outside
    this.nextGrant = 1;
  }

  join(id) {
    if (has(this.people, id)) throw new Error(`${id} has already joined`);
    this.people[id] = { grants: {}, values: [], history: [] };
  }

  person(id) {
    if (!has(this.people, id)) throw new Error(`Unknown person: ${id}`);
    return this.people[id];
  }

  // ---------- Saying yes and no ----------

  // One yes covers one field for one purpose, for a set time. There is no "everything" option.
  grant(id, purpose, field, { days = 90, detail = 'exact' } = {}) {
    const p = this.person(id);
    if (!has(this.purposes, purpose)) throw new Error(`Unknown purpose: ${purpose}`);
    const wanted = this.purposes[purpose];
    if (!has(wanted.asks, field)) throw new Error(`"${wanted.name}" doesn't ask for ${field}`);
    if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error('Consent lasts 1 to 365 days');
    if (!has(DETAIL, detail)) throw new Error(`Unknown detail: ${detail}`);
    if (!this.fields[field].coarsen) detail = 'exact';
    detail = lower(detail, wanted.asks[field].detail ?? 'exact'); // never more than was asked for
    const k = key(purpose, field), old = this.live(p, k);
    // Changing an existing yes keeps its id, so data already held under it stays covered.
    p.grants[k] = { id: old?.id ?? this.nextGrant++, purpose, field, detail, from: old?.from ?? this.today, until: this.today + days, wording: wanted.version };
    this.write(p, { what: old ? 'changed' : 'agreed', purpose, field, detail, until: this.today + days, wording: wanted.version });
    return this.sweep(id);
  }

  // Leave out purpose or field to withdraw all of them.
  withdraw(id, { purpose, field } = {}) {
    if (purpose !== undefined && !has(this.purposes, purpose)) throw new Error(`Unknown purpose: ${purpose}`);
    if (field !== undefined && !has(this.fields, field)) throw new Error(`Unknown field: ${field}`);
    return this.end(id, g => (purpose === undefined || g.purpose === purpose) && (field === undefined || g.field === field), 'withdrawn');
  }

  // New wording is a new question. Everyone who agreed to the old wording has to be asked again.
  changePurpose(purpose, change) {
    if (!has(this.purposes, purpose)) throw new Error(`Unknown purpose: ${purpose}`);
    const old = this.purposes[purpose];
    this.purposes[purpose] = { ...old, ...structuredClone(change), version: old.version + 1 };
    const result = {};
    for (const id of Object.keys(this.people)) result[id] = this.end(id, g => g.purpose === purpose, 'wording changed');
    return result;
  }

  end(id, match, why) {
    const p = this.person(id);
    for (const [k, g] of Object.entries(p.grants)) {
      if (!match(g)) continue;
      delete p.grants[k];
      this.write(p, { what: why, purpose: g.purpose, field: g.field });
    }
    return this.sweep(id);
  }

  live(p, k) {
    const g = p.grants[k];
    return g && g.until > this.today && g.wording === this.purposes[g.purpose].version ? g : undefined;
  }

  // ---------- Collecting ----------

  // Runs before anything is stored. A field nobody was given a yes for never gets past here.
  collect(id, reading) {
    const p = this.person(id), kept = [], dropped = [];
    for (const [field, raw] of Object.entries(reading)) {
      const uses = {};
      if (has(this.fields, field)) {
        for (const purpose of Object.keys(this.purposes)) {
          const g = this.live(p, key(purpose, field));
          if (g) uses[purpose] = { grant: g.id, detail: g.detail };
        }
      }
      if (!Object.keys(uses).length) { dropped.push(field); continue; }
      const v = { day: this.today, field, value: structuredClone(raw), detail: 'exact', uses };
      this.reduce(v);
      p.values.push(v);
      kept.push(field);
      for (const purpose of Object.keys(uses)) {
        if (this.purposes[purpose].outside) this.copies.push({ person: id, purpose, day: v.day, field, status: 'held' });
      }
    }
    return { kept, dropped };
  }

  // Keep no more detail than the most detailed use still allowed.
  reduce(v) {
    const finest = Object.values(v.uses).some(u => u.detail === 'exact') ? 'exact' : 'coarse';
    if (DETAIL[finest] >= DETAIL[v.detail]) return false;
    v.value = this.fields[v.field].coarsen(v.value);
    v.detail = finest;
    return true;
  }

  // ---------- Using ----------

  // The only way to read data, and it needs a purpose. Consent is checked again here, whatever was true at collection.
  read(purpose, only) {
    if (!has(this.purposes, purpose)) throw new Error(`Unknown purpose: ${purpose}`);
    const rows = [];
    for (const id of only === undefined ? Object.keys(this.people) : [only]) {
      const p = this.person(id), byDay = new Map();
      for (const v of p.values) {
        const use = v.uses[purpose], g = this.live(p, key(purpose, v.field));
        if (!use || g?.id !== use.grant) continue;
        if (!byDay.has(v.day)) byDay.set(v.day, { person: id, day: v.day });
        const detail = lower(use.detail, g.detail);
        byDay.get(v.day)[v.field] = detail === 'coarse' && v.detail === 'exact' ? this.fields[v.field].coarsen(v.value) : structuredClone(v.value);
      }
      rows.push(...byDay.values());
    }
    return rows;
  }

  // ---------- Taking it back ----------

  // Drop uses that are no longer allowed, then delete any value with no use left.
  sweep(id) {
    const p = this.person(id), result = { deleted: [], reduced: [], stillUsed: [], askedOutside: 0 };
    p.values = p.values.filter(v => {
      let lost = false;
      for (const [purpose, use] of Object.entries(v.uses)) {
        const g = this.live(p, key(purpose, v.field));
        if (g?.id === use.grant) { use.detail = lower(use.detail, g.detail); continue; }
        delete v.uses[purpose];
        lost = true;
        if (!this.purposes[purpose].outside) continue;
        const copy = this.copies.find(c => c.person === id && c.purpose === purpose && c.day === v.day && c.field === v.field && c.status === 'held');
        if (copy) { copy.status = 'asked'; copy.asked = this.today; result.askedOutside++; }
      }
      const at = { day: v.day, field: v.field };
      if (!Object.keys(v.uses).length) { result.deleted.push(at); return false; }
      if (this.reduce(v)) result.reduced.push(at);
      if (lost) result.stillUsed.push(at);
      return true;
    });
    return result;
  }

  // Move to the next day and act on every yes that has run out.
  nextDay() {
    this.today++;
    const result = {};
    for (const [id, p] of Object.entries(this.people)) {
      if (Object.values(p.grants).some(g => g.until <= this.today)) result[id] = this.end(id, g => g.until <= this.today, 'ran out');
    }
    return result;
  }

  // The outside party says it has deleted its copies. We can record that, not prove it.
  confirmDeleted(match) {
    let n = 0;
    for (const c of this.copies) if (c.status === 'asked' && match(c)) { c.status = 'confirmed'; n++; }
    return n;
  }

  // ---------- Proof ----------

  // Each line carries the hash of the one before. Lines say what was agreed, never the data itself.
  write(p, entry) {
    const line = { day: this.today, ...entry, before: p.history.at(-1)?.hash ?? '' };
    p.history.push({ ...line, hash: sha256(JSON.stringify(line)) });
  }

  receipt(id) {
    const p = this.person(id);
    const lastHash = p.history.at(-1)?.hash ?? '';
    return {
      receipt: sha256(`${id}|${this.today}|${lastHash}`).slice(0, 16), schema: 'consent-demo/1',
      person: id, day: this.today, lastHash,
      agreed: Object.keys(p.grants).filter(k => this.live(p, k)).map(k => {
        const g = p.grants[k], w = this.purposes[g.purpose];
        return { data: this.fields[g.field].name, detail: g.detail, purpose: w.name, wording: w.text, wordingVersion: g.wording, usedBy: w.who, from: g.from, until: g.until };
      }),
      howToWithdraw: 'Turn the same switch off. It takes effect at once.',
    };
  }

  // Everything held about one person, for them to see.
  held(id) { return structuredClone(this.person(id).values); }
}

// First altered line, or -1 if the history is intact.
export function checkHistory(history) {
  let before = '';
  return history.findIndex(({ hash, ...line }) => {
    const bad = line.before !== before || sha256(JSON.stringify(line)) !== hash;
    before = hash;
    return bad;
  });
}

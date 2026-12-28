// Rule-based contract extractor. No network, no dependencies; runs in a browser or Node.
// Every result carries start/end offsets into the text it was given.
const Engine = (() => {
  const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)';
  const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fourteen|fifteen|twenty|thirty|sixty|ninety)(?:\\s*\\(\\d+\\))?';

  // ---------- Dates ----------
  const DATE_RULES = [
    ['date', `\\b\\d{1,2}(?:st|nd|rd|t\\s?h)?(?:\\s+day\\s+of)?\\s+${MON}\\.?,?\\s+\\d{4}\\b`],
    ['date', `\\b${MON}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\s*,?\\s+\\d{4}\\b`],
    ['date', '\\b\\d{4}-\\d{2}-\\d{2}\\b'],
    ['date', '\\b\\d{1,2}/\\d{1,2}/\\d{4}\\b'],
    ['recurring', '\\b\\d{1,2}(?:st|nd|rd|th)\\s+(?:day\\s+)?of\\s+(?:each|every|the)\\s+(?:following\\s+)?month\\b'],
    ['period', `\\b${NUM}\\s+(?:(?:Business|Working|calendar)\\s+)?(?:hour|day|week|month|year)s?\\b`],
  ].map(([kind, re]) => [kind, new RegExp(re, 'gi')]);

  const pad = n => String(n).padStart(2, '0');
  const monthNo = t => 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(t.slice(0, 3).toLowerCase()) / 3 + 1;

  // Turns a written date into YYYY-MM-DD, or null if it is not a real calendar date.
  function iso(s) {
    let y, m, d, x;
    if ((x = s.match(/^(\d{4})-(\d\d)-(\d\d)$/))) [y, m, d] = [+x[1], +x[2], +x[3]];
    else if ((x = s.match(/^(\d+)\/(\d+)\/(\d+)$/))) {
      [d, m, y] = [+x[1], +x[2], +x[3]]; // NZ order: day first
      if (m > 12) [d, m] = [m, d]; // 9/28/2004 can only be month first
    }
    else if ((x = s.match(/^(\d+)(?:st|nd|rd|t\s?h)?(?:\s+day\s+of)?\s+([a-z]+)\.?,?\s+(\d{4})$/i))) [d, m, y] = [+x[1], monthNo(x[2]), +x[3]];
    else if ((x = s.match(/^([a-z]+)\.?\s+(\d+)(?:st|nd|rd|th)?\s*,?\s+(\d{4})$/i))) [m, d, y] = [monthNo(x[1]), +x[2], +x[3]];
    else return null;
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
  }

  const ROLES = [
    ['Start', /commenc|\bstart|effective|takes effect|\bbegin/gi],
    ['End', /expir|\bend|terminat|until/gi],
    ['Payment', /\bpa(?:y|id)|invoice|\brent\b|\bfees?\b/gi],
    ['Notice', /\bnotice/gi],
    ['Agreement date', /\bdated\b|\bmade\b|\bentered into|\bsigned/gi],
  ];
  // The nearest keyword decides. Words before the date count for more than words after it.
  function role(text, s, e) {
    const before = text.slice(Math.max(0, s - 70), s), after = text.slice(e, e + 50);
    let best = ['Other', 999];
    for (const [name, re] of ROLES) {
      for (const m of before.matchAll(re)) {
        const gap = before.length - m.index - m[0].length;
        if (gap < best[1]) best = [name, gap];
      }
      for (const m of after.matchAll(re)) if (m.index + 15 < best[1]) best = [name, m.index + 15];
    }
    return best[0];
  }

  function dates(text) {
    const all = [];
    for (const [kind, re] of DATE_RULES) for (const m of text.matchAll(re)) {
      const value = kind === 'date' ? iso(m[0]) : null;
      if (kind === 'date' && !value) continue;
      all.push({ start: m.index, end: m.index + m[0].length, text: m[0], kind, value });
    }
    all.sort((a, b) => a.start - b.start || b.end - a.end);
    const out = [];
    for (const d of all) if (!out.length || d.start >= out.at(-1).end) out.push(d);
    for (const d of out) d.role = role(text, d.start, d.end);
    return out;
  }

  // ---------- Parties ----------
  const WORD = "[\\p{Lu}\\d][\\p{L}\\d.'’&-]*";
  const SP = '(?:[ \\t]+|[ \\t]*\\n[ \\t]*)';
  const NOT_FIRST = '(?!(?:AND|And|BETWEEN|Between|THIS|This|The|THE|A|An)\\b)';
  const SUFFIX = '(?:Limited|LIMITED|Ltd\\.?|LTD\\.?|LLC|L\\.L\\.C\\.?|LLP|LP|L\\.P\\.|Inc\\.?|INC\\.?|Incorporated|INCORPORATED|Corp\\.?|CORP\\.?|Corporation|CORPORATION|Company|COMPANY|Co\\.|CO\\.|PLC|plc|GmbH|AG|N\\.A\\.|S\\.A\\.|B\\.V\\.|N\\.V\\.|Trust|Partnership|Council|University)';
  const ENTITY = new RegExp(`(?<![\\p{L}\\d])${NOT_FIRST}\\p{Lu}[\\p{L}\\d.'’&-]*(?:${SP}(?:&|and|of|the|${WORD})){0,8}?(?:,?${SP}${SUFFIX})+(?![\\p{L}\\d])`, 'gu');
  const PERSON = new RegExp(`(?<![\\p{L}\\d])${NOT_FIRST}\\p{Lu}[\\p{L}'’-]+(?:${SP}\\p{Lu}[\\p{L}'’.-]*){1,3}`, 'u');
  const NOT_PARTY = /^(?:(?:this|the)\s+)?(?:.*\b(?:agreement|contract|date|act)|deed|lease|part(?:y|ies)|services|premises|property|term|fees?|purpose|goods|products?)$/i;

  // Reads the names that follow one "between" or "parties" heading.
  function partiesAfter(text, from) {
    let pre = text.slice(0, from + 1500);
    const body = pre.slice(from).search(/^\s*1[.)]?\s+\p{Lu}/mu);
    if (body > 0) pre = pre.slice(0, from + body);
    const recital = pre.slice(from).search(/\bWHEREAS\b|\bRECITALS?\b|\bWITNESSETH\b|\bNOW,? THEREFORE\b|\bBACKGROUND\b|\bIN CONSIDERATION\b/i);
    if (recital > 0) pre = pre.slice(0, from + recital);
    const start = from, out = [];
    // Company names in a stretch of text, skipping "a Delaware Corporation" and trimming "CA 94043 and Acme Inc".
    const entities = (seg, base) => [...seg.matchAll(ENTITY)].flatMap(m => {
      if (/\ban?\s+$/i.test(seg.slice(0, m.index))) return [];
      const lead = m[0].match(/^.*\d{4,}\S*\s+and\s+/s), skip = lead ? lead[0].length : 0;
      return [{ at: base + m.index + skip, name: m[0].slice(skip) }];
    });
    const add = (i, name, alias) => { if (!out.some(p => p.start === i)) out.push({ start: i, end: i + name.length, text: name, alias }); };
    for (const m of pre.matchAll(/\([^()"“]{0,80}["“]([^"”]{2,40})["”][^()]{0,60}\)/g)) {
      const alias = m[1].trim().replace(/[,.]$/, '').replace(/^the\s+/i, '');
      if (m.index < from || !/^[\p{Lu}\d]/u.test(alias) || NOT_PARTY.test(alias)) continue;
      const seg = pre.slice(from, m.index);
      const e = entities(seg, from)[0], person = !e && seg.length < 160 && PERSON.exec(seg);
      if (e) add(e.at, e.name, alias);
      else if (person) add(from + person.index, person[0], alias);
      from = m.index + m[0].length;
    }
    if (out.length < 2) for (const e of entities(pre.slice(start, start + 500), start)) if (out.length < 2) add(e.at, e.name, null);
    return out.sort((a, b) => a.start - b.start);
  }
  function parties(text) {
    let best = [];
    for (const k of text.slice(0, 8000).matchAll(/\bbetween\b|\bamong\b|\bparties\b/gi)) {
      const got = partiesAfter(text, k.index + k[0].length);
      if (got.length > best.length) best = got;
      if (best.length >= 2) break;
    }
    return best;
  }

  // ---------- Obligations ----------
  // One unit per clause or list item. Hard-wrapped lines stay together.
  function units(text) {
    const out = [];
    let s = 0;
    const cut = /\n(?=[ \t]*(?:\n|\d+(?:\.\d+)+[.)]?\s|\d+[.)]\s|\d+\s+\p{Lu}|\([a-z]{1,4}\)\s|[-•]\s))/gu;
    for (const m of text.matchAll(cut)) { out.push([s, m.index]); s = m.index + 1; }
    out.push([s, text.length]);
    return out.filter(([a, b]) => text.slice(a, b).trim());
  }
  function sentences(text, a, b) {
    const t = text.slice(a, b), out = [];
    let s = 0;
    for (const m of t.matchAll(/;|[.](?=\s+["“(]?\p{Lu})/gu)) {
      const abbreviation = /\b(?:Ltd|No|Inc|Corp|Co|St|Mr|Ms|Mrs|Dr)$/.test(t.slice(Math.max(0, m.index - 6), m.index));
      const clauseNumber = /^\s*\d+(?:\.\d+)*$/.test(t.slice(s, m.index));
      if (abbreviation || clauseNumber) continue;
      out.push([a + s, a + m.index]);
      s = m.index + 1;
    }
    out.push([a + s, b]);
    return out;
  }

  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const MODAL = '(?:shall|must|will|may)\\s+not|cannot|agrees?\\s+not\\s+to|(?:is|are)\\s+not\\s+(?:entitled|permitted|allowed)\\s+to|(?:is|are)\\s+(?:required|obliged)\\s+to|(?:is|are)\\s+responsible\\s+for|(?:is|are)\\s+entitled\\s+to|undertakes?\\s+to|agrees?\\s+to|shall|must|will|may';
  const typeOf = (modal, subject) =>
    /^neither/i.test(subject) || /\bnot\b|cannot/i.test(modal) ? 'prohibition' : /^may|entitled/i.test(modal) ? 'right' : 'obligation';
  const CONDITION = /\b(?:if|unless|provided that|subject to|upon)\b[^,.;]*/i;

  function obligations(text, ps, ds) {
    const names = [...new Set(ps.flatMap(p => [p.alias, p.text]).filter(Boolean))].sort((a, b) => b.length - a.length);
    const S = [...names.map(esc), 'each party|both parties|either party|neither party|the parties'].join('|');
    // "the Supplier, at its own cost, must"
    const active = new RegExp(`(?<![\\p{L}\\d])(?:the\\s+)?(${S}|it|they)(?:\\s*,[^,.;]{1,80},|\\s+(?:also|\\p{L}+\\s+and))?\\s+(${MODAL})(?![\\p{L}])`, 'giu');
    // "must be returned by the Supplier"
    const passive = new RegExp(`(?<![\\p{L}])((?:must|shall|will)(?:\\s+not)?)\\s+be\\s+[^.;]*?\\bby\\s+(?:the\\s+)?(${S})(?![\\p{L}])`, 'giu');
    // "must be deleted", with nobody named
    const bare = /\b((?:must|shall)(?:\s+not)?)\s+be\b/gi;
    // "The Landlord may inspect, but must not ...": the second verb keeps the first one's subject
    const joined = new RegExp(`\\b(?:and|but|or)\\s+(${MODAL})(?![\\p{L}])`, 'giu');
    const mention = new RegExp(`(?<![\\p{L}\\d])(${S})(?![\\p{L}])`, 'giu');
    const ownerOf = s => {
      const p = ps.find(q => [q.alias, q.text].some(n => n && n.toLowerCase() === s.toLowerCase()));
      return p ? p.alias || p.text : /^(neither|either)/i.test(s) ? 'Either party' : 'Both parties';
    };
    const out = [];
    const push = (a, b, owner, type, sa, sb) => {
      while (a < b && /\s/.test(text[a])) a++;
      const t = text.slice(a, b).replace(/(?:[\s,;:.]|\b(?:and|but|or))+$/, '');
      if (t.length < 4) return;
      b = a + t.length;
      const when = ds.filter(d => d.start >= a && d.end <= b).map(d => {
        const lead = text.slice(a, d.start).match(/(?:within|by|no later than|not later than|before|at least|on|for|every|after|the)\s+(?:the\s+)?$/i);
        const tail = text.slice(d.end, b).match(/^['’]?\s+(?:of|after|from|before|following|prior to)\s[^,.;]{1,60}/i);
        return (lead ? lead[0] : '') + d.text + (tail ? tail[0] : '');
      }).join('; ');
      const c = text.slice(sa, sb).match(CONDITION);
      out.push({ start: a, end: b, text: t, owner, type, deadline: when || null, condition: c ? c[0].trim() : null });
    };

    let stem = null; // "The Supplier must:" applies to the (a), (b), (c) items below it
    for (const [a, b] of units(text)) {
      const item = text.slice(a, b).match(/^\s*(?:\([a-z]{1,4}\)|[-•])\s+/);
      if (!item) stem = null;
      else if (stem) { push(a + item[0].length, b, stem.owner, stem.type, a, b); continue; }
      let last = null; // most recent party named in this clause, for "it" and "they"
      for (const [sa, sb] of sentences(text, a, b)) {
        const s = text.slice(sa, sb), hits = [];
        for (const m of s.matchAll(active)) {
          let who = m[1];
          if (/^(it|they)$/i.test(who)) {
            const before = [...s.slice(0, m.index).matchAll(mention)].pop();
            who = before ? before[1] : last;
            if (!who) continue;
          }
          hits.push({ at: m.index, go: m.index + m[0].length - m[2].length, who: ownerOf(who), type: typeOf(m[2], m[1]) });
        }
        const free = x => !hits.some(h => x >= h.at && x <= h.go + 12);
        for (const m of s.matchAll(joined)) {
          const h = hits.filter(x => x.go < m.index).pop();
          if (h) hits.push({ at: m.index, go: m.index + m[0].length - m[1].length, who: h.who, type: typeOf(m[1], '') });
        }
        for (const m of s.matchAll(passive)) if (free(m.index)) hits.push({ at: m.index, go: m.index, who: ownerOf(m[2]), type: typeOf(m[1], '') });
        for (const m of s.matchAll(bare)) if (free(m.index)) hits.push({ at: m.index, go: m.index, who: 'Not stated', type: typeOf(m[1], '') });
        hits.sort((x, y) => x.at - y.at);
        const seen = [...s.matchAll(mention)].pop();
        if (seen) last = seen[1];
        if (hits.length && /:\s*$/.test(s)) { const h = hits.pop(); stem = { owner: h.who, type: h.type }; }
        hits.forEach((h, i) => push(sa + h.go, sa + (hits[i + 1] ? hits[i + 1].at : s.length), h.who, h.type, sa, sb));
      }
    }
    return out;
  }

  function extract(text) {
    const p = parties(text), d = dates(text);
    return { parties: p, dates: d, obligations: obligations(text, p, d) };
  }

  // ---------- Evaluation ----------
  // Gold markup: {P:..} party, {D:..} date, {O@Owner:..} duty, {N@Owner:..} ban, {R@Owner:..} right. Nesting allowed.
  function parseGold(src) {
    let text = '';
    const open = [], gold = [];
    for (let i = 0; i < src.length; i++) {
      const m = src.slice(i, i + 60).match(/^\{([PDONR])(?:@([^:]+))?:/);
      if (m) { open.push({ tag: m[1], owner: m[2], start: text.length }); i += m[0].length - 1; }
      else if (src[i] === '}' && open.length) { const g = open.pop(); g.end = text.length; g.text = text.slice(g.start, g.end); gold.push(g); }
      else text += src[i];
    }
    return { text, gold };
  }
  const TAG = { obligation: 'O', prohibition: 'N', right: 'R' };
  // counts are [true positives, false positives, false negatives]
  function score(text, gold, res) {
    const pred = [
      ...res.parties.map(x => ({ ...x, tag: 'P' })),
      ...res.dates.map(x => ({ ...x, tag: 'D' })),
      ...res.obligations.map(x => ({ ...x, tag: TAG[x.type] })),
    ];
    const counts = { Parties: [0, 0, 0], Dates: [0, 0, 0], Obligations: [0, 0, 0] }, errors = [], used = new Set();
    const group = t => (t === 'P' ? 'Parties' : t === 'D' ? 'Dates' : 'Obligations');
    const words = (a, b) => text.slice(a, b).trim().split(/\s+/).filter(Boolean).length;
    const same = (p, q) => {
      if (p.tag !== q.tag) return false;
      if (p.tag === 'P' || p.tag === 'D') return p.start === q.start && p.end === q.end;
      if (p.owner !== q.owner) return false;
      const a = Math.max(p.start, q.start), b = Math.min(p.end, q.end);
      return b > a && words(a, b) / words(Math.min(p.start, q.start), Math.max(p.end, q.end)) >= 0.5;
    };
    for (const q of gold) {
      const i = pred.findIndex((p, j) => !used.has(j) && same(p, q));
      if (i < 0) { counts[group(q.tag)][2]++; errors.push(['Missed', q]); }
      else { used.add(i); counts[group(q.tag)][0]++; }
    }
    pred.forEach((p, i) => { if (!used.has(i)) { counts[group(p.tag)][1]++; errors.push(['Extra', p]); } });
    return { counts, errors };
  }
  return { extract, parseGold, score };
})();
if (typeof module !== 'undefined') module.exports = Engine;

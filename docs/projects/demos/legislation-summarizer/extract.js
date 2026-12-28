// The word-for-word summarizer in the browser. Same steps as legsum/parse.py and
// legsum/extract.py; tests/test_js.py checks that both pick the same provisions.
const Legsum = (() => {
  const WEIGHTS = { centroid: 1, title: 1, position: 0.3, housekeeping: 0.3 };
  const WORDS_PER_PICK = 30, EARLY = 0.5, MAX_WORDS = 30;
  const STOP = new Set(`a an and any are as at be been but by does each for from has have if in into is it its
may more must no not of on or other person section subsection such than that the their them then there
these they this to under was were which who will with within act part subpart paragraph means includes
person's 1 2 3 4 5 6 7 8 9 10`.split(/\s+/));
  const HOUSEKEEPING = /Interpretation|Commencement|Definition|Transitional|amend|repeal|revoke|Act binds|Title$/i;
  const ENDS = ["ations", "ation", "ments", "ment", "ings", "ing", "ies", "ers", "er", "ed", "es", "s", "e"];
  const words = t => t.split(/\s+/).filter(Boolean);

  function clean(text) {
    const raw = text.split(/\r?\n/).map(l => l.replace(/\ufeff/g, "").replace(/\u00a0/g, " ").trimEnd()).filter(l => l.trim());
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const m = raw[i].trim().match(/^Part (\d+[A-Z]*)(?:\s*[—–:-]?\s+([A-Z].*[^.;:,—]))?$/);
      if (m && !raw[i].startsWith(" Part")) {
        let name = m[2];
        if (!name && i + 1 < raw.length) name = raw[++i].trim();
        out.push(` Part ${m[1]} — ${name || ""}`);
      } else out.push(raw[i].replace(/^\s*(?:\(\w{1,5}\)\s*)+(?=\S)/, ""));
    }
    return out;
  }

  const key = n => { const m = n.match(/(\d+)([A-Z]*)/); return [+m[1], m[2].length, m[2]]; };
  const after = (a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] > b[2] ? 1 : a[2] < b[2] ? -1 : 0);

  function parseAct(text) {
    const lines = clean(text), title = (lines[0] || "").trim();
    let part = { number: "", title, sections: [] }, section = null, last = [0, 0, ""];
    const parts = [part];
    for (const line of lines.slice(1)) {
      if (/^ Schedule\b/.test(line)) break;
      let m;
      if ((m = line.match(/^ Part (\w+) — (.*)$/))) {
        part = { number: m[1], title: m[2], sections: [] }; parts.push(part); section = null;
      } else if (line.startsWith(" ")) section = null;
      else if ((m = line.match(/^(\d+[A-Z]{0,4}) ([A-Z].*[^.;:—,])$/)) && after(key(m[1]), last) > 0 && key(m[1])[0] <= last[0] + 60) {
        last = key(m[1]); section = { number: m[1], heading: m[2], lines: [] }; part.sections.push(section);
      } else if (section) section.lines.push(line.trim());
    }
    if (!parts.some(p => p.sections.length))
      return { title, parts: [{ number: "", title, sections: [{ number: "1", heading: title, lines: lines.map(l => l.trim()) }] }] };
    const numbered = parts.filter(p => p.number);
    return { title, parts: numbered.length ? numbered : parts.slice(0, 1) };
  }

  function provisions(s) {
    const out = []; let open = null;
    for (const line of s.lines) {
      let closed;
      if (!open) {
        open = { section: s.number, heading: s.heading, lead: line, items: [] }; out.push(open);
        closed = !/(—|:|;|; and|; or|,)$/.test(line);
      } else { open.items.push(line); closed = line.endsWith("."); }
      if (closed) open = null;
    }
    return out;
  }

  const stem = w => { for (const e of ENDS) if (w.endsWith(e) && w.length - e.length >= 4) return w.slice(0, -e.length); return w; };
  const tokens = t => (t.toLowerCase().replace(/’/g, "").match(/[a-zāēīōū0-9]+/g) || []).filter(w => !STOP.has(w)).map(stem);

  function vector(text, idf) {
    const n = new Map(); let sum = 0;
    for (const w of tokens(text)) n.set(w, (n.get(w) || 0) + 1);
    for (const [w, c] of n) { const x = (1 + Math.log(c)) * (Object.hasOwn(idf.idf, w) ? idf.idf[w] : idf.default); n.set(w, x); sum += x * x; }
    const norm = Math.sqrt(sum) || 1;
    for (const [w, x] of n) n.set(w, x / norm);
    return n;
  }
  function cosine(a, b) {
    if (a.size > b.size) [a, b] = [b, a];
    let s = 0; for (const [w, x] of a) s += x * (b.get(w) || 0); return s;
  }
  function quote(p) {
    let out = words(p.lead), kept = 0;
    for (const item of p.items) {
      const w = words(item);
      if (out.length + w.length > MAX_WORDS && kept) return out.join(" ") + " …";
      kept++; out = out.concat(w);
    }
    return out.length > MAX_WORDS * 1.5 ? out.slice(0, MAX_WORDS).join(" ") + " …" : out.join(" ");
  }

  function summarize(title, sections, maxWords, idf) {
    const centroid = vector(sections.map(s => `${s.heading} ${s.lines.join(" ")}`).join(" "), idf), tv = vector(title, idf);
    // Python's round(): halves go to the even number.
    const r = maxWords / WORDS_PER_PICK, f = Math.floor(r), near = r - f === 0.5 ? f + (f % 2) : Math.round(r);
    const stretches = Math.max(2, near), pools = Array.from({ length: stretches }, () => []);
    sections.forEach((s, at) => {
      const where = at * stretches / sections.length;
      provisions(s).forEach((p, i) => {
        const text = quote(p), vec = vector(text, idf);
        let score = WEIGHTS.centroid * cosine(vec, centroid)
          + WEIGHTS.title * (cosine(vec, tv) + cosine(vec, vector(p.heading, idf))) / 2
          + WEIGHTS.position * (i === 0) - WEIGHTS.housekeeping * HOUSEKEEPING.test(p.heading);
        if (words(text).length < 6) score -= 1;
        pools[Math.floor(where)].push({ p, text, score: score - EARLY * (where % 1) });
      });
    });
    const chosen = []; let room = maxWords;
    for (const pool of pools) {
      for (const c of [...pool].sort((a, b) => b.score - a.score).slice(0, 3)) {
        const n = words(c.text).length + words(c.p.heading).length;
        if (n <= room) { chosen.push(c); room -= n; break; }
      }
    }
    if (!chosen.length) chosen.push(...pools.flat().sort((a, b) => b.score - a.score).slice(0, 1));
    return chosen.map(c => ({ section: c.p.section, heading: c.p.heading, text: c.text }));
  }
  return { parseAct, summarize };
})();
if (typeof module !== "undefined") module.exports = Legsum;

// One labeling session. Everything a person decides is an entry in `events`, in order, and the
// labels are worked out by replaying them. So the log is complete and undo removes the last entry.
//   { t:"card", i, kind, label|null, sug, sure }  a card was read (null = skipped)
//   { t:"bulk", label, items, sure }              a group of suggestions was approved
//   { t:"fix", i, label|null }                    a label was changed (null = back on the pile)
//   { t:"add", name }                             a label was added
(function (root) {
  "use strict";
  const E = typeof module !== "undefined" ? require("./engine.js") : root.Engine;
  const LEVELS = [0.5, 0.6, 0.7, 0.8, 0.9, 0.95], MIN_CHECKS = 20;

  class Session {
    constructor(data) {
      this.name = data.name; this.texts = data.texts; this.gold = data.gold || null;
      this.startLabels = data.labels; this.seed = data.seed || 1; this.events = data.events || [];
      this.space = E.vectorize(this.texts);
      this.pl = E.plan(this.texts.length, this.seed);
      this.refresh();
    }
    toJSON() {
      return { version: 1, name: this.name, labels: this.startLabels, seed: this.seed, events: this.events, texts: this.texts };
    }

    refresh() {
      this.labels = [...this.startLabels];
      this.now = new Map(); this.read = new Set(); this.done = new Set(); this.shown = 0;
      for (const e of this.events) {
        if (e.t === "add") this.labels.push(e.name);
        else if (e.t === "card") {
          this.shown++; this.read.add(e.i); this.done.add(e.i);
          if (e.label === null) this.now.delete(e.i);
          else this.now.set(e.i, { label: e.label, how: e.kind, sug: e.sug, sure: e.sure, first: e.label });
        } else if (e.t === "bulk") {
          e.items.forEach((i, n) => { this.done.add(i); this.now.set(i, { label: e.label, how: "bulk", sug: e.label, sure: e.sure[n], first: e.label }); });
        } else if (e.label === null) { this.now.delete(e.i); this.done.delete(e.i); this.read.delete(e.i); }
        else { this.read.add(e.i); this.done.add(e.i); this.now.set(e.i, { ...this.now.get(e.i), label: e.label }); }
      }
      // The model learns only from items a person has read, never from its own approved guesses.
      this.rows = [...this.now].filter(([i]) => this.read.has(i)).map(([i, x]) => [i, x.label]);
      this.model = this.rows.length ? E.train(this.space, this.rows, this.labels.length) : null;
      this.held = {};
      const c = E.next(this.space, this.pl, this.model, this.done, this.shown, "pick", this.read);
      this.card = c;
      if (c && this.model) {
        const t = E.top2(E.predict(this.model, this.space.vecs[c.item]));
        // Suggestions wait until there is something to go on, and never appear on check cards.
        c.sug = t.label; c.sure = t.sure; c.show = c.kind === "pick";
      }
    }
    push(e) { this.events.push(e); this.refresh(); }
    answer(label) {
      const c = this.card;
      if (!c) return;
      this.push({ t: "card", i: c.item, kind: c.kind, label, sug: c.show ? c.sug : null, sure: c.show ? round(c.sure) : null });
    }
    fix(i, label) { this.push({ t: "fix", i, label }); }
    undo() { const e = this.events.pop(); if (e) this.refresh(); return e; }
    addLabel(name) {
      name = name.trim();
      if (!name || this.labels.some((l) => l.toLowerCase() === name.toLowerCase())) return false;
      this.push({ t: "add", name }); return true;
    }

    // ---------- checks ----------
    heldOut(which) {
      const want = which === "checks" ? this.pl.checkSet : null;
      return this.held[which] || (this.held[which] = this.rows.length > 4 ? E.heldOut(this.space, this.rows, this.labels.length, want) : new Map());
    }
    checkCards() {
      const h = this.heldOut("checks");
      return this.rows.filter(([i]) => this.pl.checkSet.has(i) && h.has(i)).map(([i, y]) => {
        const t = E.top2(h.get(i));
        return { i, y, label: t.label, sure: t.sure, right: t.label === y };
      });
    }
    quality() {
      const c = this.checkCards(), right = c.filter((x) => x.right).length;
      return { n: c.length, right, share: c.length ? right / c.length : null, range: E.range(right, c.length) };
    }
    // Labels that a model trained without them finds unlikely.
    secondLook(limit) {
      const h = this.heldOut("all");
      return this.rows.filter(([i]) => h.has(i)).map(([i, y]) => {
        const p = h.get(i), t = E.top2(p);
        return { i, y, label: t.label, sure: t.sure, given: p[y] };
      }).filter((x) => x.label !== x.y).sort((a, b) => a.given - b.given).slice(0, limit);
    }

    // ---------- approve in bulk ----------
    // Locked until at least 20 check cards at some confidence level were right often enough.
    bulk(target) {
      const checks = this.checkCards();
      let level = null, n = 0, right = 0;
      for (const t of LEVELS) {
        const a = checks.filter((c) => c.sure >= t), r = a.filter((c) => c.right).length;
        if (a.length >= MIN_CHECKS && r / a.length >= target) { level = t; n = a.length; right = r; break; }
      }
      const groups = this.labels.map((_, label) => ({ label, items: [], checks: 0, right: 0 }));
      if (level === null) return { level, checks: checks.length, possible: this.pl.checks.length, groups };
      for (const c of checks) if (c.sure >= level) { groups[c.label].checks++; if (c.right) groups[c.label].right++; }
      this.texts.forEach((_, i) => {
        if (this.done.has(i)) return;
        const t = E.top2(E.predict(this.model, this.space.vecs[i]));
        if (t.sure >= level) groups[t.label].items.push([i, t.sure]);
      });
      groups.forEach((g) => g.items.sort((a, b) => a[1] - b[1]));
      return { level, n, right, checks: checks.length, possible: this.pl.checks.length, groups };
    }
    approve(label, pairs) {
      if (pairs.length) this.push({ t: "bulk", label, items: pairs.map((p) => p[0]), sure: pairs.map((p) => round(p[1])) });
    }

    // ---------- getting the work out ----------
    records() {
      return [...this.now].sort((a, b) => a[0] - b[0]).map(([i, x]) => ({
        text: this.texts[i], label: this.labels[x.label],
        how: { check: "read, check card", start: "read", pick: "read", bulk: x.label === x.first ? "approved in bulk" : "read" }[x.how],
        suggested: x.sug === null ? "" : this.labels[x.sug], confidence: x.sure === null ? "" : x.sure,
        changed: x.sug !== null && x.sug !== x.label,
      }));
    }
    csv() {
      const cols = ["text", "label", "how", "suggested", "confidence", "changed"];
      const q = (v) => /[",\n\r]/.test(v = String(v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
      return [cols, ...this.records().map((r) => cols.map((c) => r[c]))].map((r) => r.map(q).join(",")).join("\n") + "\n";
    }
    jsonl() { return this.records().map((r) => JSON.stringify(r)).join("\n") + "\n"; }
    // Suggestions a person changed, as preference pairs (the format used for DPO training).
    corrections() {
      return this.records().filter((r) => r.changed).map((r) => JSON.stringify({
        prompt: "Choose one label (" + this.labels.join(", ") + ") for this text:\n" + r.text, chosen: r.label, rejected: r.suggested,
      }) + "\n").join("");
    }
  }
  const round = (x) => Math.round(x * 1000) / 1000;

  // ---------- reading files ----------
  function parseCSV(s) {
    s = s.replace(/^\uFEFF/, "");
    const first = s.split("\n")[0], sep = first.split("\t").length > first.split(",").length ? "\t" : ",";
    const rows = []; let row = [], cell = "", quoted = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += c; i++; } else quoted = false; }
      else if (c === '"' && cell === "") quoted = true;
      else if (c === sep) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim()));
  }
  function tidy(texts) {
    const seen = new Set();
    return texts.map((t) => String(t || "").replace(/\s+/g, " ").trim()).filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
  }
  // Refuses a saved file that does not hang together, so a bad file cannot replace good work.
  function load(o) {
    const bad = () => { throw new Error("This is not a saved session from this tool."); };
    if (!o || o.version !== 1 || !Array.isArray(o.texts) || !Array.isArray(o.labels) || !Array.isArray(o.events)) bad();
    if (!o.texts.length || !o.texts.every((t) => typeof t === "string") || !o.labels.every((l) => typeof l === "string")) bad();
    let k = o.labels.length;
    const item = (i) => Number.isInteger(i) && i >= 0 && i < o.texts.length, lab = (y) => Number.isInteger(y) && y >= 0 && y < k;
    const num = (x) => typeof x === "number" && x >= 0 && x <= 1;
    for (const e of o.events) {
      if (e && e.t === "add" && typeof e.name === "string") k++;
      else if (e && e.t === "card" && item(e.i) && ["check", "start", "pick"].includes(e.kind) && (e.label === null || lab(e.label)) && (e.sug === null || (lab(e.sug) && num(e.sure)))) continue;
      else if (e && e.t === "bulk" && lab(e.label) && Array.isArray(e.items) && e.items.every(item) && Array.isArray(e.sure) && e.sure.length === e.items.length && e.sure.every(num)) continue;
      else if (e && e.t === "fix" && item(e.i) && (e.label === null || lab(e.label))) continue;
      else bad();
    }
    return new Session({ name: String(o.name), texts: o.texts, labels: o.labels, seed: Number(o.seed) || 1, events: o.events });
  }

  const api = { Session, parseCSV, tidy, load, MIN_CHECKS };
  if (typeof module !== "undefined") module.exports = api; else root.Labeling = api;
})(typeof self !== "undefined" ? self : this);

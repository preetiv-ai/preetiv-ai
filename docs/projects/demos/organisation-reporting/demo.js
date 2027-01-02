// The published page has no server. This file plays its part: the same rules as orgreport/flow.py and report.py, over
// saved results for December 2026 with two faults planted. tests/test_page.py checks that both say the same.
window.Demo = (() => {
  const D = window.DATA, F = D.firm, MONTHS = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec";
  const sys = d => F.data[d], name = id => F.people[id].split(",")[0];
  let log = [], broken = new Set(Object.keys(D.faults));
  const refuse = t => { throw new Error(t); };
  const add = (who, what, more) => log.push({ n: log.length + 1, at: new Date().toISOString(), who, what, ...more });

  const NUMBER = /(?<![\w.,])(\$)?(\d[\d,]*(?:\.\d+)?)\s?(%|percent|points?|million|m\b|k\b|thousand)?(?!\w)/gi;
  const DATES = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?(?: (?:to|and) \\d{1,2}(?:st|nd|rd|th)?)? (?:${MONTHS})[a-z]*\\b|\\b(?:${MONTHS})[a-z]* \\d{1,2}(?:st|nd|rd|th)?\\b|\\b20\\d\\d\\b`, "gi");
  const RISE = /\b(up|rose|risen|rise|increased?|higher|grew|more)\b/i, FALL = /\b(down|fell|fallen|fall|dropped|drop|decreased?|lower|fewer|less)\b/i;
  function values(rows) {
    const out = [];
    for (const r of rows) {
      if (r.now === null || r.held.length) continue;
      const kind = { money: "money", money2: "money", percent: "percent" }[r.unit] || "plain";
      for (const x of [r.now, r.last, r.year]) if (x !== null) out.push([kind, x, ""]);
      for (const x of [r.last, r.year]) if (x !== null && x !== r.now) {
        const way = r.now > x ? "up" : "down";
        out.push([kind, r.now - x, way]);
        if (x) out.push(["percent", (r.now / x - 1) * 100, way]);
      }
    }
    return out;
  }
  function checkComment(text, rows, dept) {
    const out = [], have = values(rows.filter(r => r.dept === dept || F.pack.includes(r.id)));
    for (const part of text.split(/(?<=[.;!?])\s+/)) for (const n of part.replace(DATES, d => " ".repeat(d.length)).matchAll(NUMBER)) {
      const raw = n[2].replace(/,+$/, "").replaceAll(",", ""), unit = (n[3] || "").toLowerCase(), size = { million: 1e6, m: 1e6, k: 1e3, thousand: 1e3 }[unit] || 1;
      const v = raw * size, slack = .5000001 * size * 10 ** -(raw.split(".")[1] || "").length, kind = n[1] ? "money" : ["%", "percent", "point", "points"].includes(unit) ? "percent" : "", shown = n[0].trim();
      const hits = have.filter(([k, x]) => Math.abs(Math.abs(x) - v) <= slack && (k === kind || (!kind && size === 1 && k === "plain"))).map(h => h[2]);
      if (!hits.length) out.push(`${shown} is not in this report`);
      else if (hits.every(Boolean)) {
        const up = RISE.test(part), down = FALL.test(part), said = up ? "up" : "down";
        if (up !== down && !hits.includes(said)) out.push(`${shown} went ${hits[0]}, not ${said}`);
      }
    }
    return out;
  }

  function state() {
    const v = structuredClone(D.views[[...broken].sort().join("+") || "none"]), last = (what, test) => log.findLast(e => e.what === what && test(e));
    for (const c of v.checks) if (!c.ok) {
      c.owned = last("owned", e => e.check === c.id && e.mark === c.mark) || null;
      if (c.owned) c.doubts = c.doubts.filter(d => sys(d) === c.owned.system || F.fed[c.owned.system]?.includes(d));
      c.accepted = last("accepted", e => e.check === c.id && e.mark === c.mark) || null;
    }
    const open = v.checks.filter(c => !c.ok && !c.accepted);
    v.comments = {};
    for (const r of v.rows) {
      r.held = open.filter(c => c.doubts.some(d => r.needs.includes(d))).map(c => c.id);
      const c = last("commented", e => e.figure === r.id && e.value === r.text.now);
      if (c) v.comments[r.id] = c;
    }
    v.reports = {};
    for (const [d, { title, signers }] of Object.entries(F.departments)) {
      const mine = v.rows.filter(r => r.dept === d), fine = mine.filter(r => r.now !== null && !r.held.length), lead = D.lead[d].map(i => fine.find(r => r.id === i)).filter(Boolean);
      const more = fine.filter(r => r.unusual && !lead.includes(r)).sort((a, b) => b.odd - a.odd).slice(0, 3);
      const notes = v.checks.filter(c => c.accepted && c.doubts.some(x => mine.some(r => r.needs.includes(x)))).map(c => ({ check: c.id, title: c.title, says: c.says, reason: c.accepted.reason, who: c.accepted.who }));
      const stamp = JSON.stringify([mine.map(r => r.text), notes, mine.map(r => v.comments[r.id]?.text || "")]), signed = log.findLast(e => e.what === "signed" && e.dept === d);
      v.reports[d] = { dept: d, title, signers, text: [...lead, ...more].map(r => r.say), notes, stamp, held: [...new Set(mine.flatMap(r => r.held))], ask: mine.filter(r => r.unusual && !r.held.length && !v.comments[r.id]).map(r => r.id),
        signed: signed?.stamp === stamp ? signed : null, changed: !!signed && signed.stamp !== stamp };
    }
    const R = Object.values(v.reports), stamp = R.map(r => r.stamp).join(), ready = R.every(r => r.signed), sent = log.filter(e => e.what === "sent");
    v.pack = { stamp, ready, signed: ready && last("pack signed", e => e.stamp === stamp) || null, sent: sent.findLast(e => e.stamp === stamp) || null, version: sent.length, fixed: [] };
    const todo = [], step = (who, due, text) => todo.push({ who, due, late: false, text }), by = {};
    for (const c of open) for (const s of c.found?.by === "rules" ? [c.found.system] : [...new Set(c.doubts.map(sys))].sort()) (by[s] ??= []).push(c.title);
    for (const [s, t] of Object.entries(by)) step(F.systems[s].owner, v.due.data, `${F.systems[s].title}: look at “${t[0]}”` + (t.length > 1 ? ` and ${t.length - 1} more` : ""));
    for (const r of R) if (!r.signed && !r.held.length) step(r.signers[0], v.due.reports, r.ask.length ? `${r.title}: explain ${r.ask.length} unusual figure${r.ask.length > 1 ? "s" : ""}, then sign` : `${r.title}: sign the report`);
    if (ready && !v.pack.signed) step(F.rules.signs_pack, v.due.pack, "Sign the organisation pack");
    return { ...v, chase: todo, log: [...log] };
  }

  const names = ids => ids.map(name).join(" or ");
  function act(who, todo, a) {
    const s = state(), check = id => s.checks.find(c => c.id === id && !c.ok);
    if (todo === "fix") {
      const f = D.faults[a.fault];
      if (who !== F.systems[f.system].owner) refuse(`Only ${names([F.systems[f.system].owner])} can do that.`);
      broken.delete(a.fault);
      add(who, "fixed", { text: f.fix });
    } else if (todo === "own") for (const id of a.checks) {
      const c = check(id);
      if (!c || !c.doubts.some(d => sys(d) === a.system)) refuse("That check is not waiting for this system.");
      if (who !== F.systems[a.system].owner) refuse(`Only ${names([F.systems[a.system].owner])} can say that ${F.systems[a.system].title} is wrong.`);
      add(who, "owned", { check: id, mark: c.mark, system: a.system });
    } else if (todo === "accept") {
      const c = check(a.check), most = F.rules.accept_up_to, money = n => "$" + Math.round(n).toLocaleString("en-NZ");
      if (who !== F.rules.may_accept) refuse(`Only ${names([F.rules.may_accept])} can accept a difference.`);
      if (!c) refuse("That check has not failed.");
      if (c.amount === null || c.amount > most) refuse(`Only a difference of up to ${money(most)} can be accepted. ` + (c.amount !== null ? `This one is ${money(c.amount)}.` : "This one has no amount, so the data must be fixed."));
      if (a.reason.trim().split(/\s+/).length < 4) refuse("Give the reason. It is printed in the report.");
      add(who, "accepted", { check: a.check, mark: c.mark, amount: c.amount, reason: a.reason.trim() });
    } else if (todo === "comment") {
      const mine = s.rows.filter(r => a.figures.includes(r.id)), text = a.text.trim().replace(/\s+/g, " "), source = a.source.trim();
      if (!mine.length || new Set(mine.map(r => r.dept)).size > 1) refuse("Choose figures from one department.");
      const d = F.departments[mine[0].dept];
      if (!d.signers.includes(who)) refuse(`Only ${names(d.signers)} can explain ${d.title} figures.`);
      if (mine.some(r => r.held.length)) refuse("This figure is held. Wait until its data is right.");
      if (text.length < 15) refuse("Say what happened in a sentence.");
      const wrong = checkComment(text, s.rows, mine[0].dept), against = wrong.filter(w => w.includes(" went "));
      if (against.length || (wrong.length && !source)) refuse((against.length ? against : wrong).join(". ") + (against.length ? ". Correct it." : ". Correct it, or say where it comes from."));
      for (const r of mine) add(who, "commented", { figure: r.id, value: r.text.now, text, source: wrong.length ? source : "" });
    } else if (todo === "sign") {
      const r = s.reports[a.dept];
      if (!r.signers.includes(who)) refuse(`Only ${names(r.signers)} can sign the ${r.title} report.`);
      if (r.held.length) refuse(`Held by ${r.held.length} failed check${r.held.length > 1 ? "s" : ""}. Fix the data first.`);
      if (r.ask.length) refuse("Explain first: " + r.ask.map(i => s.rows.find(x => x.id === i).name.toLowerCase()).join(", ") + ".");
      if (!r.signed) add(who, "signed", { dept: a.dept, stamp: r.stamp });
    } else if (todo === "sign_pack") {
      if (who !== F.rules.signs_pack) refuse(`Only ${names([F.rules.signs_pack])} can sign the pack, and not if they signed a report in it.`);
      if (!s.pack.ready) refuse("Not signed yet: " + Object.values(s.reports).filter(r => !r.signed).map(r => r.title).join(", ") + ".");
      if (!s.pack.signed) add(who, "pack signed", { stamp: s.pack.stamp });
    } else if (todo === "send") {
      if (s.pack.sent) refuse(`Already sent as version ${s.pack.sent.version}.`);
      if (!s.pack.signed) refuse("The pack is not signed.");
      add("system", "sent", { stamp: s.pack.stamp, version: s.pack.version + 1 });
    }
    return state();
  }
  return { state, act, checkComment, restart() { log = []; broken = new Set(Object.keys(D.faults)); return state(); }, faults: () => [...broken] };
})();

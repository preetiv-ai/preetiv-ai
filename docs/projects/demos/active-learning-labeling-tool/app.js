{
  "use strict";
  const $ = (id) => document.getElementById(id);
  const { Session, parseCSV, tidy, load, MIN_CHECKS } = self.Labeling, E = self.Engine, KEY = "active-learning-labeling-tool";
  const pct = (x) => Math.round(x * 100) + "%", num = (n) => n.toLocaleString("en-NZ");
  const PREFILL = 40, MAX = 10000, PAGE = 8;
  let S, more = PAGE, timer = 0, downloads = null, storageOff = false;

  // Text from the pile is always set as text, never as markup.
  function el(tag, props, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids.filter((k) => k !== null && k !== undefined));
    return n;
  }

  // ---------- keeping work ----------
  function keep() {
    try {
      const o = S.gold ? { sample: true, events: S.events } : S;
      localStorage.setItem(KEY, JSON.stringify(o)); storageOff = false;
    } catch { storageOff = true; }
  }
  function sample(events) {
    const s = new Session({ ...self.SAMPLE, events: events || [] });
    if (!events) for (let n = 0; n < PREFILL; n++) s.answer(s.gold[s.card.item]);
    return s;
  }
  function recall() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY));
      if (!o) return null;
      if (!o.sample) return load(o);
      load({ version: 1, name: "", texts: self.SAMPLE.texts, labels: self.SAMPLE.labels, events: o.events });
      return sample(o.events);
    } catch { return null; }
  }

  // ---------- the card ----------
  function act(fn) { fn(); more = PAGE; keep(); draw(); $("card").focus({ preventScroll: true }); }
  function drawCard() {
    const c = S.card, box = $("card"), left = S.texts.length - S.done.size;
    box.replaceChildren();
    if (!c) {
      box.append(el("p", { className: "text", textContent: "The pile is finished. Every text has been labeled or skipped." }), el("p", { className: "hint", textContent: "Save your labels below." }));
    } else {
      const kind = { check: "Check card: picked at random, with no suggestion, to test the model fairly", start: S.shown < E.SEED_CARDS ? `Starting card ${S.shown + 1} of ${E.SEED_CARDS}: the model has too little to go on yet` : "The next card in the pile", pick: "Picked because the model is unsure" }[c.kind];
      const hint = el("p", { className: "hint" });
      if (c.show) {
        const words = E.why(S.space, S.model, S.space.vecs[c.item], c.sug, 3);
        hint.append("Suggested: ", el("b", { textContent: S.labels[c.sug] }), `, ${pct(c.sure)} sure` + (words.length ? `, from “${words.join("”, “")}”` : "") + ". Press Enter to accept.");
      }
      box.append(el("p", { className: "kind", textContent: kind }), el("p", { className: "text", textContent: S.texts[c.item] }), hint);
    }
    $("keys").replaceChildren(...S.labels.map((name, y) => el("button", { className: c && c.show && c.sug === y ? "sug" : "", disabled: !c, onclick: () => act(() => S.answer(y)) }, el("span", { textContent: name }), y < 9 ? el("kbd", { textContent: y + 1 }) : null)));
    $("skip").disabled = !c; $("undo").disabled = !S.events.length;
    $("auto").hidden = !S.gold; $("auto").disabled = !c;
    $("autonote").textContent = S.gold ? "“Answer for me” gives the dataset's own answers, so you can see what happens later without reading hundreds of cards." : "";
    $("intro").textContent = S.gold
      ? `This is a pile of ${num(S.texts.length)} real messages to a bank. The first ${PREFILL} cards were answered with the dataset's own labels. Carry on from there, or use your own texts.`
      : `${S.name}: ${num(S.texts.length)} texts, ${num(left)} still to label.`;
  }

  // ---------- what the check cards say ----------
  function drawSide() {
    const q = S.quality(), read = S.read.size, count = S.labels.map(() => 0);
    let bulk = 0, changed = 0, offered = 0;
    for (const x of S.now.values()) { count[x.label]++; if (x.how === "bulk") bulk++; else if (x.sug !== null) { offered++; if (x.sug !== x.first) changed++; } }
    const top = Math.max(1, ...count);
    $("side").replaceChildren(
      el("div", {}, el("p", { className: "big", textContent: q.n >= 5 ? pct(q.share) : "–" }),
        el("p", { textContent: q.n >= 5 ? `right on ${q.n} check cards. The true figure is likely between ${pct(q.range[0])} and ${pct(q.range[1])}. This check tends to read a little low.` : `The model's score appears after 5 check cards. ${q.n} so far.` })),
      el("div", {}, el("p", {}, el("b", { textContent: `${num(read)} cards read` }), bulk ? `, ${num(bulk)} approved in groups` : "", `, ${num(S.texts.length - S.done.size)} left`),
        el("p", { className: "note", textContent: offered ? `You changed ${changed} of ${offered} suggestions. The cards you see are the hard ones, so this is not the model's score.` : "" }),
        storageOff ? el("p", { className: "note", textContent: "This browser is not keeping your work. Save the whole session below before you leave." }) : null),
      el("div", {}, ...S.labels.map((n, y) => el("div", { className: "bar" }, el("span", { textContent: n }), el("i", { style: `width:${100 * count[y] / top}%` }), el("b", { textContent: count[y] })))));
  }

  function drawBulk() {
    const box = $("bulk"), b = S.bulk(+$("target").value);
    box.replaceChildren();
    if (!S.card && S.done.size === S.texts.length) return box.append(el("p", { textContent: "Nothing is left to approve." }));
    if (b.level === null) {
      if (b.possible < MIN_CHECKS) return box.append(el("p", { textContent: `This pile is too small for group approval. It needs ${MIN_CHECKS} check cards, and a pile of ${S.texts.length} has ${b.possible}.` }));
      const few = b.checks < MIN_CHECKS;
      return box.append(el("p", { textContent: few ? `Locked until ${MIN_CHECKS} check cards are answered. You have ${b.checks}. Every fifth card is one.` : `Still locked. After ${b.checks} check cards, the model is not right often enough at any confidence level. Label more cards, or accept a lower figure.` }),
        few ? el("div", { className: "meter" }, el("i", { style: `width:${100 * b.checks / MIN_CHECKS}%` })) : null || "");
    }
    const total = b.groups.reduce((s, g) => s + g.items.length, 0);
    box.append(el("p", { textContent: total ? `${num(total)} unread texts are ready. When the model was at least ${pct(b.level)} sure, it was right on ${b.right} of ${b.n} check cards. Open a group, untick what is wrong, then approve. The least sure come first.` : "No unread text reaches that level now." }));
    for (const g of b.groups) {
      if (!g.items.length) continue;
      const off = new Set(), go = el("button", { className: "main" });
      const name = () => { go.textContent = `Approve ${num(g.items.length - off.size)} as ${S.labels[g.label]}`; go.disabled = off.size === g.items.length; };
      const list = el("ul"), LIMIT = 200;
      const add = (from) => {
        g.items.slice(from, from + LIMIT).forEach(([i, sure]) => {
          const tick = el("input", { type: "checkbox", checked: true });
          tick.onchange = () => { tick.checked ? off.delete(i) : off.add(i); name(); };
          list.append(el("li", {}, el("label", {}, tick, el("span", { textContent: S.texts[i] }), el("small", { textContent: pct(sure) }))));
        });
        if (from + LIMIT < g.items.length) { const m = el("li"), more = el("button", { textContent: "Show more", onclick: () => { m.remove(); add(from + LIMIT); } }); m.append(more); list.append(m); }
      };
      go.onclick = () => act(() => S.approve(g.label, g.items.filter(([i]) => !off.has(i))));
      name();
      const d = el("details", { className: "group" }, el("summary", {}, el("b", { textContent: S.labels[g.label] }), el("span", { textContent: `${num(g.items.length)} texts` }),
        el("small", { textContent: g.checks ? `right on ${g.right} of ${g.checks} check cards` : "no check card has tested this label" })));
      d.ontoggle = () => { if (d.open && !list.children.length) { add(0); d.append(list, go); } };
      box.append(d);
    }
  }

  function chooser(i, value) {
    const s = el("select", { ariaLabel: "Label" }, ...S.labels.map((n, y) => el("option", { value: y, textContent: n })), el("option", { value: "none", textContent: "Put back on the pile" }));
    s.value = value;
    s.onchange = () => act(() => S.fix(i, s.value === "none" ? null : +s.value));
    return s;
  }
  function drawLook() {
    const list = S.secondLook(5);
    $("look").replaceChildren(...(list.length ? list.map((x) => el("div", { className: "item" },
      el("p", {}, S.texts[x.i], el("small", { textContent: `You said ${S.labels[x.y]}. The model expects ${S.labels[x.label]}, ${pct(x.sure)} sure.` })), chooser(x.i, x.y)))
      : [el("p", { className: "note", textContent: "Nothing to look at yet." })]));
  }
  function drawTable() {
    const f = $("filter").value, find = $("search").value.trim().toLowerCase();
    const rows = [...S.now].reverse().filter(([i, x]) => (f === "all" || (f === "changed" ? x.sug !== null && x.sug !== x.label : x.how === f)) && (!find || S.texts[i].toLowerCase().includes(find)));
    const how = (x) => x.how === "bulk" ? (x.label === x.first ? `Approved in a group, ${pct(x.sure)} sure` : `Suggested ${S.labels[x.sug]} in a group, then changed`)
      : x.how === "check" ? "Check card, no suggestion shown" : x.sug === null ? "Read, no suggestion shown" : x.sug === x.label ? `Accepted the suggestion, ${pct(x.sure)} sure` : `Changed from ${S.labels[x.sug]}, ${pct(x.sure)} sure`;
    $("table").replaceChildren(...rows.slice(0, more).map(([i, x]) => el("div", { className: "item" }, el("p", {}, S.texts[i], el("small", { textContent: how(x) })), chooser(i, x.label))),
      rows.length ? (rows.length > more ? el("button", { textContent: `Show more (${num(rows.length - more)} left)`, onclick: () => { more += 40; drawTable(); } }) : "") : el("p", { className: "note", textContent: "No labels to show here." }));
  }
  // The next card appears at once. The checks need several small trainings, so they follow.
  function draw() {
    drawCard(); clearTimeout(timer);
    timer = setTimeout(() => { drawSide(); drawBulk(); drawLook(); drawTable(); }, 30);
  }

  // ---------- your own texts ----------
  let raw = "", rows = [];
  function setupNote(t) { $("setupnote").textContent = t; }
  function readPaste() {
    raw = $("paste").value;
    const table = $("format").value === "table";
    $("colbox").hidden = !table;
    rows = table ? parseCSV(raw) : [];
    if (table && rows.length) {
      const was = $("column").value, len = rows[0].map((_, c) => rows.slice(1, 40).reduce((s, r) => s + (r[c] || "").length, 0));
      $("column").replaceChildren(...rows[0].map((h, c) => el("option", { value: c, textContent: h || `Column ${c + 1}` })));
      $("column").value = was && was < rows[0].length ? was : len.indexOf(Math.max(...len));
    }
  }
  function openSetup(on) { $("setup").hidden = !on; if (on) { $("setup").scrollIntoView({ block: "start" }); $("paste").focus({ preventScroll: true }); } }
  $("new").onclick = () => openSetup($("setup").hidden);
  $("cancel").onclick = () => openSetup(false);
  $("paste").oninput = readPaste; $("format").onchange = () => { $("column").replaceChildren(); readPaste(); };
  $("file").onchange = async () => {
    const f = $("file").files[0];
    if (!f) return;
    try {
      const t = await f.text();
      if (/\.json$/i.test(f.name)) { S = load(JSON.parse(t)); keep(); openSetup(false); draw(); return; }
      $("paste").value = t; $("format").value = /\.(csv|tsv)$/i.test(f.name) ? "table" : "lines"; $("column").replaceChildren(); readPaste();
      setupNote(`Read ${f.name}.`);
    } catch (e) { setupNote(e instanceof SyntaxError ? "That file could not be read." : e.message); }
    $("file").value = "";
  };
  $("begin").onclick = () => {
    readPaste();
    const texts = tidy($("format").value === "table" ? rows.slice(1).map((r) => r[+$("column").value]) : raw.split("\n"));
    const names = tidy($("labels").value.split(/[,\n]/));
    if (texts.length < 10) return setupNote(`Add at least 10 different texts. There ${texts.length === 1 ? "is 1" : "are " + texts.length} so far.`);
    if (texts.length > MAX) return setupNote(`This tool takes up to ${num(MAX)} texts at once. There are ${num(texts.length)}.`);
    if (names.length < 2) return setupNote("Add at least two labels.");
    setupNote("Reading the texts…");
    setTimeout(() => {
      S = new Session({ name: "Your pile", texts, labels: names, seed: 1 + Math.floor(Math.random() * 1e9) });
      setupNote("Your texts stay in this browser. Nothing is uploaded."); $("paste").value = ""; openSetup(false); act(() => {});
    }, 30);
  };
  // Clearing a pile asks once more, in the button itself.
  let sure = 0;
  $("restart").onclick = () => {
    const b = $("restart");
    if (Date.now() - sure > 4000) { sure = Date.now(); b.textContent = "Press again to clear every label"; setTimeout(() => { b.textContent = "Start this pile again"; }, 4000); return; }
    sure = 0; b.textContent = "Start this pile again";
    act(() => { S.events = []; S.refresh(); });
  };

  $("skip").onclick = () => act(() => S.answer(null));
  $("undo").onclick = () => act(() => S.undo());
  $("auto").onclick = () => act(() => { for (let n = 0; n < 20 && S.card; n++) S.answer(S.gold[S.card.item]); });
  $("addform").onsubmit = (e) => { e.preventDefault(); const v = $("addname").value; $("addname").value = ""; act(() => S.addLabel(v)); };
  $("target").onchange = drawBulk;
  $("filter").onchange = $("search").oninput = () => { more = PAGE; drawTable(); };
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !S || e.target.closest("input,select,textarea")) return;
    const c = S.card, k = e.key.toLowerCase();
    if (k === "z" && S.events.length) act(() => S.undo());
    else if (!c) return;
    else if (k === "s") act(() => S.answer(null));
    else if (k === "enter" && c.show && !e.target.closest("button,summary,a")) { e.preventDefault(); act(() => S.answer(c.sug)); }
    else if (/^[1-9]$/.test(k) && +k <= S.labels.length) act(() => S.answer(+k - 1));
  });

  // ---------- saving ----------
  if (self.claude?.use) claude.use("downloads").then((d) => { downloads = d; }).catch(() => {});
  $("exports").onclick = async (e) => {
    const x = e.target.dataset.x;
    if (!x) return;
    const say = (t) => { $("saved").textContent = t; };
    if (x === "copy") return navigator.clipboard.writeText(S.csv()).then(() => say("Copied."), () => say("The browser refused to copy."));
    const [filename, data] = { csv: () => ["labels.csv", S.csv()], jsonl: () => ["labels.jsonl", S.jsonl()], corrections: () => ["changed-suggestions.jsonl", S.corrections()], session: () => ["labeling-session.json", JSON.stringify(S)] }[x]();
    if (!data.trim()) return say("There is nothing to save there yet.");
    try {
      if (downloads) await downloads.save({ filename, data });
      else { const a = el("a", { href: URL.createObjectURL(new Blob([data])), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
      say(`Saved ${filename}.`);
    } catch { say("The file was not saved. Copy CSV still works."); }
  };

  // ---------- the evidence ----------
  const R = self.RESULTS, NAMES = { bank: "Bank messages, 8 topics", sms: "Texts, spam or not", mood: "Reddit comments, 3 moods" };
  function line(fig, s) {
    const svg = fig.querySelector("svg"), W = svg.clientWidth || 300, H = 230, L = 38, B = 28, T = 12, P = W - 8;
    const x = (n) => L + (P - L) * n / R.labels, y = (v) => H - B - (H - B - T) * (v - 0.2) / 0.8;
    const path = (a) => a.map((v, j) => (j ? "L" : "M") + x((j + 1) * R.step).toFixed(1) + " " + y(v).toFixed(1)).join("");
    const at = 11, a = s.f1.tool, r = s.f1.random, over = a[at] - r[at] > 0.03;
    svg.innerHTML = [0.2, 0.6, 1].map((v) => `<line x1="${L}" x2="${P}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`).join("")
      + [0, 100, 200, 300].map((n) => `<text x="${x(n)}" y="${H - 6}" text-anchor="${n === 300 ? "end" : "middle"}">${n}</text>`).join("")
      + `<path d="${path(r)}" fill="none" stroke="var(--other)" stroke-width="2"/><path d="${path(a)}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>`
      + (over ? `<text class="t" x="${x(60)}" y="${y(Math.max(...a)) - 8 < 14 ? 22 : y(Math.max(...a)) - 8}" dy="-6">This tool</text><text x="${x(200)}" y="${y(r[19]) + 24}">Random order</text>` : `<text class="t" x="${x(150)}" y="${y(Math.max(a[15], r[15])) - 14}" text-anchor="middle">No clear difference</text>`)
      + `<line class="cur" y1="${T}" y2="${H - B}" stroke="var(--ink)" visibility="hidden"/>`;
    const tip = fig.querySelector(".tip"), cur = svg.querySelector(".cur");
    svg.onpointermove = (e) => {
      const j = Math.max(0, Math.min(a.length - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - L) / (P - L) * R.labels / R.step) - 1)), px = x((j + 1) * R.step);
      cur.setAttribute("x1", px); cur.setAttribute("x2", px); cur.setAttribute("visibility", "visible");
      tip.hidden = false; tip.textContent = `${(j + 1) * R.step} labels: tool ${a[j].toFixed(2)}, random ${r[j].toFixed(2)}`;
      tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, px - tip.offsetWidth / 2)) + "px"; tip.style.bottom = "-6px";
    };
    svg.onpointerleave = () => { tip.hidden = true; cur.setAttribute("visibility", "hidden"); };
  }
  function evidence() {
    const { bank, sms, mood } = R.sets, reach = (v) => v === null ? `more than ${R.labels}` : v;
    $("prooftext").textContent = `I replayed ${R.repeats} labeling sessions per pile, with the dataset's answers in place of a person, and scored each model on texts it never saw. To get within 5% of a model trained on the whole pile, the bank messages took ${reach(bank.reach.tool)} labels instead of ${reach(bank.reach.random)} in random order, and spam took ${reach(sms.reach.tool)} instead of ${reach(sms.reach.random)}. For moods, choosing cards made no clear difference. The score is F1, averaged over the labels, where 1 is perfect.`;
    const figs = Object.entries(R.sets).map(([k, s]) => {
      const f = el("figure", {}, el("figcaption", { textContent: NAMES[k] })), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("role", "img"); svg.setAttribute("aria-label", `${NAMES[k]}: score against number of labels. The numbers are in the table below.`);
      f.append(svg, el("p", { className: "note", textContent: "Cards labeled" }), el("div", { className: "tip", hidden: true }));
      return [f, s];
    });
    $("charts").replaceChildren(...figs.map((f) => f[0]));
    const ro = new ResizeObserver(() => figs.forEach(([f, s]) => line(f, s)));
    ro.observe($("charts"));
    const b = bank.stops[1];
    $("checktext").textContent = `The tool shows you the hardest cards, so scoring the model on them makes it look far worse than it is. Check cards are random, so their score lands much closer, usually a little low. After ${b.at} bank messages:`;
    $("bars").replaceChildren(...[["True score on unseen texts", b.truth], ["Score on the check cards", b.check], ["Score on all your cards", b.all, "other"]].map(([n, v, c]) => el("div", { className: "bar " + (c || "") }, el("span", { textContent: n }), el("i", { style: `width:${100 * v}%` }), el("b", { textContent: pct(v) }))));
    const head = ["Pile", "Cards", "F1, random", "F1, this tool", "Right on unseen texts", "Check cards say", "All cards say", "Offered in groups", "Of those, right"];
    $("numbers").replaceChildren(el("table", {}, el("tr", {}, ...head.map((h) => el("th", { textContent: h }))), ...Object.entries(R.sets).flatMap(([k, s]) => s.stops.map((t) => el("tr", {},
      ...[NAMES[k], t.at, s.f1.random[t.at / R.step - 1].toFixed(2), s.f1.tool[t.at / R.step - 1].toFixed(2), pct(t.truth), pct(t.check), pct(t.all), t.bulkOffered ? `${pct(t.bulkShare)} (${t.bulkOffered} of ${R.repeats} runs)` : "never", t.bulkOffered ? (100 * t.bulkRight).toFixed(1) + "%" : "–"].map((v) => el("td", { textContent: v })))))));
  }

  // A new version of the page reloads it. Answers are already kept; this keeps a half-filled form.
  const hot = self.claude?.hot, fields = ["paste", "labels", "format"];
  hot?.snapshot?.(() => ({ open: !$("setup").hidden, v: fields.map((f) => $(f).value) }));
  const back = (d) => { if (d?.open) { fields.forEach((f, n) => { $(f).value = d.v[n]; }); readPaste(); $("setup").hidden = false; } };
  hot?.ready ? hot.ready(back) : back(hot?.data);

  S = recall() || sample();
  draw(); evidence();
}

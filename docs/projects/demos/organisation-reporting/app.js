// One page for two uses: the local desk talks to orgreport/web.py, and the published page to demo.js.
{
const live = window.LIVE, F = live ? live.firm : DATA.firm, $ = id => document.getElementById(id);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const name = id => (F.people[id] || id).split(",")[0], role = id => (F.people[id] || "").split(", ")[1] || "", day = d => new Date(d + "T12:00").toLocaleDateString("en-NZ", { day: "numeric", month: "long" });
let v = live ? live.view : Demo.state(), who = live?.who || "ana", open = { kind: "", id: "" }, note = "", drafts = {};
const sysOf = d => F.data[d], row = id => v.rows.find(r => r.id === id), failed = () => v.checks.filter(c => !c.ok && !c.accepted), doubts = s => failed().filter(c => c.doubts.some(d => sysOf(d) === s));
const fig = p => typeof p === "string" ? esc(p) : `<button class="num" data-fig="${p.f}">${esc(p.t)}</button>`;

async function act(todo, args = {}) {
  note = "";
  try {
    if (live) {
      const r = await fetch("/api/act", { method: "POST", headers: { "X-Key": live.key }, body: JSON.stringify({ who, do: todo, args }) }), got = await r.json();
      if (!r.ok) throw new Error(got.problem);
      v = got;
    } else v = Demo.act(who, todo, args);
    if (todo === "comment") delete drafts[open.id];
    say({ comment: "Explanation saved", sign: "Report signed", sign_pack: "Pack signed", send: "Sent once. Sending again is refused.", fix: "Data fixed and checked again", own: "The other side's reports are released", accept: "Difference accepted", again: "Checked again" }[todo]);
  } catch (e) { note = e.message; }
  draw();
}
let timer;
function say(t) { $("toast").textContent = t; clearTimeout(timer); timer = setTimeout(() => $("toast").textContent = "", 3500); }

function status(r) {
  if (r.held.length) return ["bad", "Held: its data is in doubt"];
  if (r.signed) return ["go", `Signed by ${name(r.signed.who)}`];
  if (r.ask.length) return ["ask", `${r.ask.length} unusual figure${r.ask.length > 1 ? "s" : ""} to explain`];
  return ["", r.changed ? "Changed since it was signed" : "Ready to sign"];
}
function draw() {
  $("title").textContent = `${v.words} reports`;
  $("sub").textContent = `${F.name}, ${F.what}. ${v.rows.length} figures from ${Object.keys(F.systems).length} systems.`;
  $("who").innerHTML = Object.keys(F.people).filter(p => !live?.who || p === who).map(p => `<option value="${p}"${p === who ? " selected" : ""}>${esc(F.people[p])}</option>`).join("");
  const node = (kind, id, title, [cls, text]) => `<li><button class="node ${cls}" data-open="${kind}:${id}" aria-pressed="${open.kind === kind && open.id === id}"><b>${esc(title)}</b><span>${esc(text)}</span></button></li>`;
  $("systems").innerHTML = Object.entries(F.systems).map(([s, x]) => node("system", s, x.title, doubts(s).length ? ["bad", `${doubts(s).length} check${doubts(s).length > 1 ? "s" : ""} failed`] : ["", "Agrees with the others"])).join("");
  $("reports").innerHTML = Object.values(v.reports).map(r => node("report", r.dept, r.title, status(r))).join("");
  const p = v.pack, signed = Object.values(v.reports).filter(r => r.signed).length;
  $("pack").innerHTML = `<dl>${F.pack.map(i => `<dt>${esc(row(i).name)}</dt><dd>${row(i).held.length ? "held" : `<button class="num" data-fig="${i}">${esc(row(i).text.now)}</button>`}</dd>`).join("")}</dl>
    <p>${p.sent ? `Sent as version ${p.sent.version}.` : p.signed ? `Signed by ${esc(name(p.signed.who))}. Ready to send.` : `${signed} of 5 reports signed.`}</p>` +
    (p.sent ? "" : p.signed ? `<button class="main" data-do="send">Send the pack</button>` : p.ready ? `<button class="main" data-do="sign_pack">Sign the pack</button>` : "");
  $("todo").innerHTML = v.chase.map(t => {
    const to = Object.values(v.reports).find(r => t.text.startsWith(r.title + ": ") && !t.text.includes("look at")), s = Object.keys(F.systems).find(s => t.text.startsWith(F.systems[s].title + ": look at"));
    return `<li><b>${esc(name(t.who))}</b>${esc(t.text)}<br><small class="${t.late ? "late" : ""}">${t.late ? "Late, was due" : "Due"} ${day(t.due)}</small>${to || s ? `<br><button data-go="${s ? "system:" + s : "report:" + to.dept}" data-as="${t.who}">${live?.who ? "Open" : `Act as ${esc(name(t.who).split(" ")[0])}`}</button>` : live?.who ? "" : `<br><button data-go=":" data-as="${t.who}">Act as ${esc(name(t.who).split(" ")[0])}</button>`}</li>`;
  }).join("") || `<li>${p.sent ? "Nobody. The pack has gone out." : "Nobody. The pack can be sent."}</li>`;
  $("finish").innerHTML = live ? `<button data-do="again">Check the data again</button>` : v.log.length ? `<button id="restart">Start the demo again</button>` : "";
  $("open").innerHTML = (note ? `<p class="err" role="alert">${esc(note)}</p>` : "") + (open.kind === "system" ? system(open.id) : report(open.id));
  $("log").innerHTML = [...v.log].reverse().slice(0, 40).map(e => `<li><span>${new Date(e.at).toLocaleString("en-NZ", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span><div><b>${esc(e.who === "system" ? "The desk" : name(e.who))}</b> ${esc(event(e))}</div></li>`).join("") || "<li><span>Nothing yet</span></li>";
  wires();
}
const title = id => v.checks.find(c => c.id === id)?.title || id;
const event = e => ({ signed: () => `signed the ${F.departments[e.dept]?.title} report`, "pack signed": () => "signed the organisation pack", sent: () => `sent the pack, version ${e.version}`, commented: () => `explained ${row(e.figure)?.name}: ${e.text}`, accepted: () => `accepted a difference of $${Math.round(e.amount)}: ${e.reason}`, owned: () => `said ${F.systems[e.system].title} is the one that is wrong in “${title(e.check)}”`, fixed: () => e.text, suggested: () => `suggested a cause for “${title(e.check)}”` }[e.what] || (() => e.what))();

const range = r => {
  if (r.low === null || r.now === null) return "";
  const a = Math.min(r.low, r.now), b = Math.max(r.high, r.now), at = x => b === a ? 50 : (x - a) / (b - a) * 100;
  return `<div class="range" title="Last 12 months: ${esc(r.text.low)} to ${esc(r.text.high)}"><i data-l="${at(r.low)}" data-w="${at(r.high) - at(r.low)}"></i><u data-l="${at(r.now)}"></u></div>`;
};
function report(d) {
  const r = v.reports[d], rows = v.rows.filter(x => x.dept === d), mine = r.signers.includes(who), said = {};
  for (const x of rows) if (v.comments[x.id]) (said[v.comments[x.id].text] ??= { ...v.comments[x.id], names: [] }).names.push(x.name);
  return `<h2>${esc(r.title)}</h2><div class="story">${r.text.map(t => `<p>${t.map(fig).join("")}</p>`).join("")}</div>` +
    Object.values(said).map(c => `<p><b>${esc(c.names.join(", "))}.</b> ${esc(c.text)} <small>${esc(name(c.who))}${c.source ? ". Source: " + esc(c.source) : ""}</small></p>`).join("") +
    r.notes.map(n => `<p><b>Known difference.</b> ${esc(n.title)}: ${esc(n.says)} ${esc(n.reason)} <small>Accepted by ${esc(name(n.who))}</small></p>`).join("") +
    (r.held.length ? `<div class="box"><p><b>Held.</b> Figures in red use data that failed a check. They go back in when the data is right.</p>${r.held.map(c => `<p>${esc(title(c))}: ${esc(v.checks.find(x => x.id === c).says)}</p>`).join("")}</div>` : "") +
    (r.ask.length ? `<div class="box"><p><b>These are well outside their last 12 months. What happened?</b></p><div class="pick">${r.ask.map(i => `<label><input type="checkbox" id="pick-${i}" value="${i}" checked>${esc(row(i).name)}</label>`).join("")}</div>
      <label for="text">Explanation, printed in the report</label><textarea id="text" rows="3">${esc(drafts[d]?.text)}</textarea><label for="from">Source, if you use a figure that is not in this report</label><input type="text" id="from" value="${esc(drafts[d]?.from)}">
      <button class="main" data-do="comment">Save explanation</button>${live || !DATA.examples[d] ? "" : `<button id="example">Use an example</button>`}</div>` : "") +
    (!r.held.length && !r.ask.length && !r.signed ? `<div class="box"><p>${mine ? "Everything is checked and explained." : `${esc(r.signers.map(name).join(" or "))} signs this report.`}</p><button class="main" data-do="sign">Sign this report</button></div>` : "") +
    `<h3>All figures</h3><table><thead><tr><th>Figure</th><th class="n">${esc(v.words)}</th><th class="n wide">${esc(v.before)}</th><th class="n wide">${esc(v.ago)}</th><th>Last 12 months</th></tr></thead><tbody>${rows.map(x => `<tr class="${x.held.length ? "held" : x.unusual ? "odd" : ""}"><td>${esc(x.name)}${x.held.length ? "" : x.unusual ? `<span class="tag">unusual</span>` : ""}</td><td class="n"><button class="num" data-fig="${x.id}">${x.held.length ? "held" : esc(x.text.now)}</button></td><td class="n wide">${esc(x.text.last)}</td><td class="n wide">${esc(x.text.year)}</td><td>${range(x)}</td></tr>`).join("")}</tbody></table>`;
}
function system(s) {
  const x = F.systems[s], bad = doubts(s), all = v.checks.filter(c => c.doubts.some(d => sysOf(d) === s)), fix = live ? null : Demo.faults().find(f => DATA.faults[f].system === s);
  const cell = n => n === null ? "nothing" : "$" + n.toLocaleString("en-NZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `<h2>${esc(x.title)}</h2><p>${esc(name(x.owner))} looks after this system. ${bad.length ? "" : "Every check on it passed."}</p>` + bad.map(c => {
    const other = [...new Set(c.doubts.map(sysOf))].length > 1, money = c.between[0];
    return `<h3>${esc(c.title)}</h3><p>${esc(c.says)}</p><div class="scroll"><table><thead><tr><th>Where</th>${money ? `<th class="n">${esc(c.between[0])}</th><th class="n">${esc(c.between[1])}</th>` : ""}<th>Detail</th></tr></thead><tbody>${c.rows.slice(0, 8).map(r => `<tr><td>${esc(r.key.replace("/", ", "))}</td>${money ? `<td class="n">${cell(r.a)}</td><td class="n">${cell(r.b)}</td>` : ""}<td>${esc(r.note)}</td></tr>`).join("")}</tbody></table></div>${c.count > 8 ? `<p>And ${c.count - 8} more.</p>` : ""}
      <div class="box"><p><b>${c.found ? c.found.by === "rules" ? "Likely cause." : `Suggestion from ${esc(c.found.by)}, not checked by anyone.` : "No known cause fits."}</b> ${esc(c.found?.says)} ${esc(c.found?.ask)}</p>${c.found?.unseen?.length ? `<p class="err">It gives numbers it never saw: ${esc(c.found.unseen.join(", "))}</p>` : ""}
      ${c.owned ? `<p>${esc(name(c.owned.who))} said ${esc(F.systems[c.owned.system].title)} is the one that is wrong, so reports that do not use it can go on.</p>` : other ? `<button data-own="${c.id}">${!c.found?.system || c.found.system === s ? "Yes, the" : "No, the"} mistake is in ${esc(x.title)}</button>` : ""}
      ${c.amount !== null && who === F.rules.may_accept ? `<p><label for="reason">Or accept the difference, if it is at most $${F.rules.accept_up_to.toLocaleString("en-NZ")}. Why?</label><input type="text" id="reason"><button data-accept="${c.id}">Accept it</button></p>` : ""}</div>`;
  }).join("") + (fix ? `<button class="main" data-fix="${fix}">${esc(DATA.faults[fix].button)}</button>` : "") + (bad.length ? "" : `<h3>Checks</h3><ul>${all.map(c => `<li>${esc(c.title)}</li>`).join("")}</ul>`);
}
function source(id) {
  const r = row(id), two = v.checks.find(c => c.id === "twice");
  $("sbody").innerHTML = `<h2 id="sname">${esc(r.name)}</h2><p class="big">${r.held.length ? "held" : esc(r.text.now)}</p><p>${esc(r.means)}</p>` +
    (r.held.length ? `<p class="err">It would read ${esc(r.text.now)}, but ${esc(r.held.map(title).join("; "))} failed.</p>` : "") +
    `<p>${esc(v.before)}: ${esc(r.text.last)}. ${esc(v.ago)}: ${esc(r.text.year)}. Last 12 months: ${esc(r.text.low)} to ${esc(r.text.high)}.</p><h3>Comes from</h3><ul>${r.from.map(f => `<li>${esc(f.system)}: ${esc(f.what)}, ${esc(f.file)}</li>`).join("")}</ul>
    <h3>How it is worked out</h3><pre>${esc(r.sql)}</pre><p>${two.rows.some(x => x.key === id) ? "A second program got a different answer." : "A second program, which reads the files itself, got the same answer."}</p>`;
  $("source").showModal();
}
function wires() {
  const svg = $("wires"), box = svg.getBoundingClientRect(), at = el => { const b = el.getBoundingClientRect(); return [b.left - box.left, b.right - box.left, b.top - box.top + b.height / 2]; };
  if (!box.width) return;
  const node = (k, i) => document.querySelector(`[data-open="${k}:${i}"]`), line = (a, b, cls) => { const [, x, y] = at(a), [X, , Y] = at(b), m = (x + X) / 2; return `<path class="${cls}" d="M${x} ${y}C${m} ${y} ${m} ${Y} ${X} ${Y}"/>`; };
  const links = {};
  for (const r of v.rows) for (const d of r.needs) { const k = sysOf(d) + ":" + r.dept; links[k] ||= r.held.some(c => v.checks.find(x => x.id === c).doubts.includes(d)); }
  svg.innerHTML = Object.entries(links).sort((a, b) => a[1] - b[1]).map(([k, bad]) => line(node("system", k.split(":")[0]), node("report", k.split(":")[1]), bad ? "bad" : "")).join("") +
    Object.values(v.reports).map(r => line(node("report", r.dept), $("pack"), r.held.length ? "bad" : r.signed ? "go" : "")).join("");
  for (const el of document.querySelectorAll("[data-l]")) { el.style.left = el.dataset.l + "%"; if (el.dataset.w) el.style.width = el.dataset.w + "%"; }
}
function show(to) { [open.kind, open.id] = to.split(":"); note = ""; draw(); if (innerWidth < 821) $("open").scrollIntoView(); }

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.fig) source(d.fig);
  else if (b.id === "close") $("source").close();
  else if (d.open) show(d.open);
  else if (d.go) { if (!live?.who) who = d.as; d.go === ":" ? draw() : show(d.go); }
  else if (d.own) act("own", { checks: doubts(open.id).filter(c => JSON.stringify(c.found) === JSON.stringify(v.checks.find(x => x.id === d.own).found)).map(c => c.id), system: open.id });
  else if (d.accept) act("accept", { check: d.accept, reason: $("reason").value });
  else if (d.fix) act("fix", { fault: d.fix });
  else if (d.do === "comment") act("comment", { figures: [...document.querySelectorAll(".pick input:checked")].map(x => x.value), text: $("text").value, source: $("from").value });
  else if (d.do === "sign") act("sign", { dept: open.id });
  else if (d.do) act(d.do);
  else if (b.id === "example") { drafts[open.id] = { text: DATA.examples[open.id], from: "" }; draw(); }
  else if (b.id === "restart") { v = Demo.restart(); drafts = {}; start(); }
});
document.addEventListener("input", e => { if (["text", "from"].includes(e.target.id)) drafts[open.id] = { text: $("text").value, from: $("from").value }; });
$("who").addEventListener("change", e => { who = e.target.value; note = ""; draw(); });
const watch = new ResizeObserver(wires);

function start() {
  const s = Object.keys(F.systems).find(s => doubts(s).some(c => c.found?.system === s)) || Object.keys(F.systems).find(s => doubts(s).length);
  open = s ? { kind: "system", id: s } : { kind: "report", id: "sales" };
  if (!live?.who) who = s ? F.systems[s].owner : "ana";
  draw();
}
start();
watch.observe($("map"));
if (!live) {
  $("results").hidden = false;
  $("results").innerHTML = DATA.results;
  for (const el of document.querySelectorAll("#results [data-w]")) el.style.width = el.dataset.w + "%";
}
$("foot").textContent = live ? "Everything is kept on this computer." : "The company, its people and all data are made up. This page replays saved checks in your browser, so nothing is sent anywhere. The program itself reads the files and keeps the log.";
}

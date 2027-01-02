{
const $ = id => document.getElementById(id);
const live = window.LIVE === true;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const ENDED = {ok: "Finished", failed: "Failed", handed_over: "Handed to a person", running: "Never finished"};
let board = window.BOARD || null, open = null, step = 0, shown = 15, timer = null;

const clock = t => new Date(t * 1000).toLocaleTimeString("en-NZ", {hour: "2-digit", minute: "2-digit", hour12: false, timeZone: board.zone});
const day = t => new Date(t * 1000).toLocaleDateString("en-NZ", {weekday: "long", day: "numeric", month: "long", timeZone: board.zone});
const span = s => s < .95 ? Math.round(s * 1000) + " ms" : s < 90 ? s.toFixed(s < 10 ? 1 : 0) + " s" : s < 5400 ? Math.round(s / 60) + " min" : (s / 3600).toFixed(1) + " h";
const num = n => Number(n).toLocaleString("en-NZ");
const plural = (n, w) => `${num(n)} ${w}${n === 1 ? "" : "s"}`;
const version = r => r.version ? " version " + r.version : "";
const get = async path => { const r = await fetch(path); if (!r.ok) throw new Error(r.status); return r.json(); };

// ------------------------------------------------------------------ the board
function drawBoard() {
  const t1 = board.now, t0 = t1 - board.hours * 3600, runs = board.runs;
  const agents = [...new Set(runs.map(r => r.agent))].sort((a, b) => runs.filter(r => r.agent === b).length - runs.filter(r => r.agent === a).length || a.localeCompare(b));
  const openNow = board.alerts.filter(a => !a.closed);
  $("clock").textContent = `${day(t1)}, ${clock(t1)}`;
  const failed = runs.filter(r => r.state === "failed").length;
  $("summary").textContent = runs.length ? `${plural(runs.length, "run")} by ${plural(agents.length, "agent")} in ${board.hours} hours. ${num(failed)} failed. ${openNow.length ? plural(openNow.length, "alert") + " open." : "No alerts open."}`
    : "Nothing has arrived yet. Set CONTROL_ROOM_URL for an agent and run it once.";
  const w = Math.max(200, $("board").clientWidth - (innerWidth > 760 ? 338 : 0)), x = t => (t - t0) / (t1 - t0) * w;
  const first = Math.ceil(t0 / 3600) * 3600, gap = w < 500 ? 6 : 3, hours = [];
  for (let t = first; t < t1; t += 3600) { const h = Number(clock(t).slice(0, 2)); if (h % gap === 0 && x(t) > 14 && x(t) < w - 14) hours.push([t, h]); }
  $("board").innerHTML = agents.map(a => {
    const mine = runs.filter(r => r.agent === a), bad = mine.filter(r => r.state === "failed").length, hand = mine.filter(r => r.state === "handed_over").length;
    const marks = mine.slice().sort((p, q) => (p.state === "failed") - (q.state === "failed")).map(r => {
      const X = Math.min(w - 3, Math.max(0, x(r.start))).toFixed(1);
      if (r.state === "failed") return `<rect x="${X}" y="10" width="3" height="40" fill="var(--bad)"/>`;
      if (r.state === "handed_over") return `<rect x="${X}" y="25" width="3.4" height="19" fill="var(--mint)" stroke="var(--ink)"/>`;
      if (r.state === "running") return `<rect x="${X}" y="12" width="4" height="36" fill="none" stroke="var(--bad)" stroke-dasharray="3 2"/>`;
      return `<rect x="${X}" y="27" width="2" height="15" fill="var(--ink)" opacity=".8"/>`;
    }).join("");
    const bars = board.alerts.filter(l => l.agents.includes(a)).map(l => `<rect x="${Math.max(0, x(l.opened)).toFixed(1)}" y="1" width="${Math.max(4, x(l.closed || t1) - Math.max(0, x(l.opened))).toFixed(1)}" height="5" fill="var(--bad)"/>`).join("");
    const v = mine[0].version;
    return `<div class="lane"><div><b>${esc(a)}</b><small>${v ? "version " + esc(v) : ""}</small></div>
      <svg data-agent="${esc(a)}" role="img" aria-label="${esc(a)}: ${plural(mine.length, "run")}, ${bad} failed"><line x1="0" x2="${w}" y1="50.5" y2="50.5" stroke="var(--ink)" opacity=".35"/>${bars}${marks}</svg>
      <div class="num">${plural(mine.length, "run")}<br>${bad ? `<b style="color:var(--bad);font-size:14px;display:inline">${bad} failed</b>` : hand ? hand + " handed over" : "none failed"}</div></div>`;
  }).join("") + `<div class="hours"><span></span><div>${hours.map(([t, h]) => `<span style="left:${(x(t) / w * 100).toFixed(2)}%">${String(h).padStart(2, "0")}:00</span>`).join("")}</div></div>`;
  for (const svg of $("board").querySelectorAll("svg")) {
    const near = e => { const X = e.clientX - svg.getBoundingClientRect().left;
      return runs.filter(r => r.agent === svg.dataset.agent).map(r => [Math.abs(x(r.start) - X) - (r.state === "failed" ? 3 : 0), r]).sort((a, b) => a[0] - b[0])[0][1]; };
    svg.onclick = e => show(near(e).id, true);
    svg.onmousemove = e => { const r = near(e); let t = svg.querySelector("title"); if (!t) { t = document.createElementNS("http://www.w3.org/2000/svg", "title"); svg.prepend(t); } t.textContent = `${clock(r.start)}: ${ENDED[r.state]}${r.error ? ", " + r.error.type : ""}. Click to open.`; };
  }
}

function drawAlerts() {
  const list = board.alerts.slice().sort((a, b) => (a.closed ? 1 : 0) - (b.closed ? 1 : 0) || b.opened - a.opened);
  $("alerts").innerHTML = list.length ? list.map(a => `<div class="alert"><div><time>${clock(a.opened)}</time><div class="level ${a.closed ? "" : a.severity}">${a.closed ? "Over at " + clock(a.closed) : a.severity === "page" ? "Wake someone" : "Look today"}</div></div>
    <div class="body"><div class="what">${esc(a.title)}</div><p>${esc(a.why)}${a.version ? ` It began after version ${esc(a.version)} went out.` : ""}${a.taken_by ? ` ${esc(a.taken_by)} is on it.` : ""}</p></div>
    <div class="sidebtn">${a.runs.length ? `<button class="go" type="button" data-run="${esc(a.runs[a.runs.length - 1])}">Open a run</button>` : ""}${live && !a.closed && !a.taken_by ? `<button class="go" type="button" data-take="${esc(a.id)}">I'm on it</button>` : ""}</div></div>`).join("") : "<p>None in this time.</p>";
}

// -------------------------------------------------------------------- one run
async function show(id, scroll) {
  let d;
  try { d = live ? await get("api/runs/" + encodeURIComponent(id)) : (window.RUNS || {})[id]; } catch { d = null; }
  const f = d ? d.facts : board.runs.find(r => r.id === id);
  if (!f) return;
  stop();
  open = {id, d, f};
  if (d) { const bad = d.steps.findIndex(s => s.error && s.error.type !== "tool_error"); step = bad >= 0 ? bad : Math.max(0, d.steps.length - 1); whole(d.steps); }
  drawRun();
  if (scroll) { history.replaceState(null, "", "#run-" + id); $("run-part").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}); }
}

/* A chat sends its whole history with every call. Only the new part was stored, so mark what was there before. */
function whole(steps) {
  for (const s of steps) { try { s.in = s.input == null ? null : JSON.parse(s.input); } catch { s.in = s.input; } try { s.out = s.output == null ? null : JSON.parse(s.output); } catch { s.out = s.output; } }
}

function pretty(v) {
  if (v == null) return "Nothing recorded";
  if (typeof v === "string") { try { const j = JSON.parse(v); if (typeof j === "object") return JSON.stringify(j, null, 1); } catch {} return v; }
  return JSON.stringify(v, null, 1);
}
function messages(list) {
  return list.map(m => `<div class="msg"><b>${esc(({system: "Rules", user: "Customer", assistant: "Agent", tool: "Answer from " + (m.name || "a tool")})[m.role] || m.role)}</b>${esc(m.content || "")}${m.call ? esc(`${m.content ? "\n" : ""}Calls ${m.call.name}(${JSON.stringify(m.call.arguments)})`) : ""}${(m.tool_calls || []).map(c => esc(`Calls ${c.function.name}(${c.function.arguments})`)).join("\n")}</div>`).join("");
}
function input(s) {
  const m = s.in && s.in.messages;
  if (s.kind === "model" && m) return m["~from"] ? `<p>${plural(m["~first"], "earlier message")}, and:</p>` + messages(m["~then"]) : Array.isArray(m) ? messages(m) : `<pre>${esc(pretty(s.in))}</pre>`;
  return `<pre>${esc(pretty(s.in))}</pre>`;
}
function output(s) {
  if (s.kind === "model" && s.out && s.out.role) return messages([s.out]);
  return `<pre>${esc(pretty(s.out))}</pre>`;
}
const KIND = {model: "AI model", tool: "tool", agent: "another agent", value: "recorded value"};

function drawRun() {
  const {id, d, f} = open, box = $("run");
  const head = `<div class="runhead"><div><h2>${esc(f.agent)}, ${clock(f.start)}</h2><p>Run ${esc(id)}.${esc(version(f)) ? " " + esc(version(f).trim().replace(/^v/, "V")) + "." : ""} ${ENDED[f.state]}${f.end ? " after " + span(f.end - f.start) : ""}. ${plural(f.steps, "step")}, ${num(f.tokens)} tokens${f.cost ? ", US$" + f.cost.toFixed(4) : ""}.</p>
    ${f.error ? `<p class="error">${esc(f.error.type)}: ${esc(f.error.message || f.note || "")}</p>` : f.note ? `<p>${esc(f.note)}</p>` : ""}</div>
    ${d && d.steps.length ? `<div class="sidebtn"><button class="go" id="back" type="button">Back</button><button class="go" id="play" type="button">${timer ? "Pause" : "Play"}</button><button class="go" id="next" type="button">Next</button></div>` : ""}</div>`;
  if (!d) { box.innerHTML = head + `<p>This page carries the steps of ${Object.keys(window.RUNS || {}).length} of the day's runs, and this is not one of them. The control room itself keeps them all.</p>`; return; }
  const a = f.start, b = Math.max(f.end || f.last_seen, a + .001), s = d.steps[step];
  const before = box.querySelector("ol.steps")?.scrollTop || 0;
  box.innerHTML = head + (s ? `<div class="view"><ol class="steps">${d.steps.map((q, i) => `<li><button type="button" data-step="${i}" class="${i === step ? "on " : ""}${timer && i > step ? "later " : ""}${q.error ? "bad" : ""}" ${i === step ? 'aria-current="step"' : ""}><span class="no">${i + 1}</span><span class="nm">${esc(q.name)}<small>${KIND[q.kind] || "step"}${q.writes ? ", changes something" : ""}${q.error ? ", " + (q.error.type === "tool_error" ? "returned an error" : esc(q.error.type)) : ""}</small></span><span class="bar"><i style="left:${Math.min(99, (q.start - a) / (b - a) * 100).toFixed(2)}%;width:${(((q.end || q.start) - q.start) / (b - a) * 100).toFixed(2)}%"></i></span><span class="ms">${q.end ? span(q.end - q.start) : ""}</span></button></li>`).join("")}</ol>
    <div class="detail"><h3>Step ${step + 1}: ${esc(s.name)}</h3><h4>What it was given</h4>${input(s)}<h4>What came back</h4>${s.error && s.out == null ? `<pre class="error">${esc(s.error.type)}: ${esc(s.error.message)}</pre>` : output(s)}${s.approved_by ? `<p>Approved by ${esc(s.approved_by)}.</p>` : ""}</div></div>` : "<p>It has no steps yet.</p>") + replays(d, f, id);
  const list = box.querySelector("ol.steps");
  if (list) { list.scrollTop = before; const on = list.querySelector(".on"); const top = on.offsetTop - list.offsetTop; if (top < list.scrollTop || top + on.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 2; }
}

function replays(d, f, id) {
  const WORD = {same: "Same as recorded", different: "Different", "went live": "Finished", held: "Stopped before a change"};
  const bad = d.steps.findIndex(s => s.error && s.error.type !== "tool_error") + 1;
  const tell = r => r.status === "same" ? `${plural(r.replayed, "step")} from the recording in ${span(r.seconds)}. No model or tool was called, and it failed in the same place.`.replace(f.state === "failed" ? "" : ", and it failed in the same place", "")
    : r.status === "held" ? `${plural(r.replayed, "step")} from the recording, ${r.live} for real. It was about to call ${r.got.name}.`
    : r.status === "went live" ? `${plural(r.replayed, "step")} from the recording, ${r.live} for real. ${r.error ? "It then ended with " + r.error.type + "." : "It got to the end" + (r.output && r.output.ended ? ": " + r.output.ended + "." : ".")}` : r.why;
  const cmd = c => `<div class="cmd"><code>${esc(c)}</code><button class="small" type="button" data-copy="${esc(c)}">Copy</button></div>`;
  const done = (d.replays || []).map(r => `<div class="rep"><div><strong>${esc(WORD[r.status] || r.status)}</strong><p>${esc(r.what || "")}</p></div><p>${esc(tell(r))}</p>${r.command ? cmd(r.command) : ""}</div>`).join("");
  return `<div class="replays"><h3>Replay</h3>${done || `<div class="rep"><p>Run it again with the recorded answers</p>${cmd("python agentroom.py replay " + id)}</div>${bad ? `<div class="rep"><p>After the fix, carry on from step ${bad}</p>${cmd(`python agentroom.py replay ${id} --from ${bad}`)}</div>` : ""}`}</div>`;
}
function stop() { clearInterval(timer); timer = null; }
function move(by) { step = Math.max(0, Math.min(open.d.steps.length - 1, step + by)); drawRun(); }
function play() {
  if (timer) { stop(); return drawRun(); }
  if (step >= open.d.steps.length - 1 || open.d.steps[step].error) step = 0;
  timer = setInterval(() => { if (step >= open.d.steps.length - 1) { stop(); drawRun(); } else move(1); }, 900);
  drawRun();
}

// ------------------------------------------------------------------- the list
let found = null;
function drawRuns() {
  const a = $("f-agent").value, st = $("f-state").value, q = $("f-text").value.trim().toLowerCase();
  const rows = (found || board.runs).filter(r => (!a || r.agent === a) && (!st || r.state === st) && (found || !q || [r.id, r.agent, r.version, r.note, r.error && r.error.type, r.error && r.error.message, r.blame].join(" ").toLowerCase().includes(q) || (window.RUNS && window.RUNS[r.id] && window.RUNS[r.id].steps.some(s => ((s.input || "") + (s.output || "")).toLowerCase().includes(q)))));
  $("runs").tBodies[0].innerHTML = rows.slice(0, shown).map(r => `<tr data-run="${esc(r.id)}"><td><button type="button" data-run="${esc(r.id)}">${clock(r.start)}</button></td><td>${esc(r.agent)}</td><td class="${r.state === "failed" || r.state === "running" ? "error" : ""}">${ENDED[r.state]}${r.error && r.error.type !== "failed" ? ": " + esc(r.error.type) : ""}</td><td class="n">${r.steps}</td><td class="n">${r.end ? span(r.end - r.start) : ""}</td><td class="n">${num(r.tokens)}</td></tr>`).join("") || `<tr><td colspan="6">No runs match.</td></tr>`;
  $("more").hidden = rows.length <= shown;
  $("more").textContent = `Show more (${num(rows.length - shown)} left)`;
}
function agentsList() {
  const was = $("f-agent").value;
  $("f-agent").innerHTML = `<option value="">All</option>` + [...new Set(board.runs.map(r => r.agent))].sort().map(a => `<option>${esc(a)}</option>`).join("");
  $("f-agent").value = was;
}

function drawProof() {
  const p = window.PROOF;
  if (live || !p) { $("proof").hidden = true; $("credit").textContent = "Kept on this computer, in controlroom.db."; return; }
  $("p-of").textContent = p.alerts.this.of;
  $("chart").innerHTML = Object.entries(p.alerts.this.kinds).map(([k, [c, of]]) => `<div class="ch"><span>${esc(k[0].toUpperCase() + k.slice(1))}</span><div class="b" title="This: ${c} of ${of}. Usual rule: ${p.alerts.fixed.kinds[k][0]} of ${of}"><i style="width:${c / of * 100}%"></i><i class="u" style="width:${p.alerts.fixed.kinds[k][0] / of * 100}%"></i></div><span class="v">${c} of ${of}</span></div>`).join("");
  const t = p.alerts.this, u = p.alerts.fixed;
  $("p-alerts").textContent = `In all: ${t.caught} of ${t.of}, against ${u.caught}. It sent ${t.messages_per_week} messages a week, ${t.false_per_week} of them about nothing, against ${u.messages_per_week} and ${u.false_per_week}. The usual rule is quicker on bad releases: ${u.kinds["bad release"][2]} minutes against ${t.kinds["bad release"][2]}.`;
  const r = p.replays;
  $("replays").innerHTML = [[num(r.tally.same), `of ${num(r.runs)} runs came out exactly the same, with no model or tool called. The other one is a tool that kept hold of the agent's own list and changed it later.`],
    [(r.seconds_replaying / r.runs * 1000).toFixed(0) + " ms", "for a typical replay."],
    [num(r.exactly_right), `of ${num(r.changes_tried)} replays with edited agent code (six edits, one harmless) named the right first step that changes, or none.`],
    [num(r.drifted), `runs showed a tool that answers differently now: in the customer lookup, "province" has become "state".`],
    [`${p.recovery.recovered} of ${p.recovery.broken}`, `runs cut off by a made-up outage finished when replayed from the broken step with a live small model. ${p.recovery.right} of them did what the customer asked and the rules allow.`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join("");
}

// -------------------------------------------------------------------- start up
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-step],[data-run],[data-copy],[data-take],#play,#next,#back");
  if (!t) return;
  if (t.dataset.step) { stop(); step = Number(t.dataset.step); drawRun(); }
  else if (t.id === "play") play();
  else if (t.id === "next") { stop(); move(1); }
  else if (t.id === "back") { stop(); move(-1); }
  else if (t.dataset.copy) { try { await navigator.clipboard.writeText(t.dataset.copy); t.textContent = "Copied"; } catch { t.textContent = "Select and copy"; } }
  else if (t.dataset.take) { await fetch(`api/alerts/${t.dataset.take}/take`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({by: "Someone here"})}); refresh(); }
  else if (t.dataset.run) show(t.dataset.run, true);
});
$("filters").addEventListener("submit", e => e.preventDefault());
let wait;
$("filters").addEventListener("input", () => { shown = 15; clearTimeout(wait); wait = setTimeout(async () => { const q = $("f-text").value.trim(); found = live && q ? await get("api/runs?limit=500&text=" + encodeURIComponent(q)).catch(() => null) : null; drawRuns(); }, live ? 300 : 0); });
$("more").addEventListener("click", () => { shown += 50; drawRuns(); });
let width = 0;
const boardSize = new ResizeObserver(() => { if (board && $("board").clientWidth !== width) { width = $("board").clientWidth; drawBoard(); } });

async function refresh() {
  try { board = await get("api/board"); } catch (e) { if (!board) { $("summary").textContent = "Can't read the control room: " + e.message; } return; }
  drawBoard(); drawAlerts(); agentsList(); drawRuns();
}
async function start() {
  if (live) { await refresh(); setInterval(refresh, 10000); } else { drawBoard(); drawAlerts(); agentsList(); drawRuns(); }
  drawProof();
  if (!board) return;
  boardSize.observe($("board"));
  const asked = location.hash.startsWith("#run-") ? location.hash.slice(5) : null;
  const first = board.alerts.find(a => a.kind === "step_down" && a.runs.length && (live || window.RUNS[a.runs[0]]));
  const pick = asked || (live ? (first ? first.runs[0] : (board.runs[0] || {}).id) : board.show) || (first && first.runs[0]);
  if (pick) await show(pick, Boolean(asked)); else $("run-part").hidden = true;
}
start();
}

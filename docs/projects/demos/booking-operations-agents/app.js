import { STORIES, findX } from './core/stories.js';
import { BUSINESSES } from './core/business.js';
import { RESULTS } from './results.js';
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const NAMES = { frontdesk: 'Front desk', booking: 'Booking', changes: 'Changes', waitlist: 'Waitlist', noshow: 'No-shows', refunds: 'Refunds', staff: 'Staff', all: 'One agent' };
const server = 'server' in document.documentElement.dataset;
let business = location.hash === '#dental' ? 'dental' : 'vet', base, desk, fresh, people = [], who = 1, day, story = null, at = 0, busy = false, seen = new Map(), steps = [], sampler = null, x = null, picked = null;

// ---- opening the desk: a Postgres inside this tab, or the server that sent this page
async function bytes(url, say) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} did not load`); const parts = [], rd = r.body.getReader(); let n = 0;
  for (let p; !(p = await rd.read()).done;) { parts.push(p.value); say(n += p.value.length); } return new Blob(parts);
}
async function openLocal() {
  const at = document.documentElement.dataset.pglite || new URL('./vendor/pglite/', import.meta.url).href, got = {}, say = k => n => { got[k] = n; $('wait').textContent = `Starting the database in your browser: ${(Object.values(got).reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} of about 16 MB`; };
  const [{ PGlite }, core, seed, models, wasm, data, init, schema] = await Promise.all([import(at + 'index.js'), import('./core/desk.js'), import('./core/seed.js'), import('./core/models.js'),
    bytes(at + 'pglite.wasm', say(0)), bytes(at + 'pglite.data', say(1)), bytes(at + 'initdb.wasm', say(2)), fetch('core/schema.sql').then(r => r.text())]);
  const { SAVED } = await import('./saved.js'); const compile = async b => WebAssembly.compile(await b.arrayBuffer());
  const opts = { pgliteWasmModule: await compile(wasm), initdbWasmModule: await compile(init), fsBundle: data };
  $('wait').textContent = 'Filling the calendar…'; await new Promise(r => setTimeout(r, 30));
  const masters = {};
  const master = async () => {
    if (!masters[business]) { const first = new PGlite(opts); await first.exec(`set time zone '${seed.TZ}'`); await first.exec(schema); await first.exec(seed.seedSQL({ business })); masters[business] = await first.dumpDataDir('none'); await first.close(); }
    return masters[business];
  };
  const live = async prompt => { const r = await sampler(prompt, { cache: false }); return models.firstJSON(r.text); };
  fresh = async () => {
    await desk?.close(); const db = new PGlite({ ...opts, loadDataDir: await master() }); await db.exec(`set time zone '${seed.TZ}'`);
    const sql = (role, q, p) => role ? db.transaction(async t => { await t.exec(`set local role agent_${role.replace(/\W/g, '')}`); return t.query(q, p); }) : db.query(q, p);
    desk = new core.Desk({ sql, ask: (p, s) => models.saved(SAVED, sampler ? live : null)(p, s), onStep: s => { steps.push(s); drawSteps(); } }); desk.close = () => db.close(); await desk.open();
    people = (await db.query(`select k.id, k.name, string_agg(p.name, ', ' order by p.id) as pets from customers k join pets p on p.customer_id = k.id group by k.id order by k.id`)).rows; x = await findX(desk);
  };
  await fresh();
  if (self.claude?.use) claude.use('sample').then(s => { sampler = s; drawOwn(); }).catch(() => {});
}
async function openServer() {
  let token = ''; const call = async (name, body) => {
    const r = await fetch('/api/' + name, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: JSON.stringify(body) });
    if (r.status === 401) { await askToken(t => token = t); return call(name, body); } const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
  };
  desk = { board: (from, to) => call('board', { from, to }), thread: customer => call('thread', { customer }), decide: (id, yes) => call('decide', { id, yes, who: 'staff page' }), checkIn: id => call('checkin', { id }), clinicCancel: id => call('cancel', { id }), setClock: to => call('clock', { to }),
    receive: (customer, text) => call('message', { customer, text }).then(r => desk.last = r.id), answerOne: async () => { for (let i = 0; i < 300; i++) { steps = (await call('steps', { message: desk.last })); drawSteps(); if ((await desk.thread(who)).some(m => m.from === 'out' && m.id > desk.last)) return; await new Promise(r => setTimeout(r, 700)); } } };
  ({ business, people } = await desk.board('2027-02-17', '2027-02-17'));
}
function askToken(done) { return new Promise(r => { $('wait').innerHTML = '<form id="tf"><label>Desk token <input id="tok" type="password"></label> <button>Open</button></form>'; $('tf').onsubmit = e => { e.preventDefault(); done($('tok').value); $('wait').textContent = ''; r(); }; }); }

// ---- drawing
const mins = s => +s.slice(-5, -3) * 60 + +s.slice(-2), clock = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')}`;
const nice = d => new Date(d.slice(0, 10) + 'T00:00Z').toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const addDay = (d, n) => new Date(Date.parse(d.slice(0, 10) + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
const active = b => ['held', 'booked', 'arrived'].includes(b.status), sign = b => `${b.status} ${b.start} ${b.staff_id}`;
async function draw(jump) {
  base ??= (await desk.board('2027-02-17', '2027-02-17')).now.slice(0, 10); const first = base, wide = await desk.board(first, addDay(first, 13)), now = wide.now; day ??= now.slice(0, 10);
  const changed = seen.size ? wide.bookings.filter(b => seen.get(b.id) !== sign(b)) : []; if (jump && changed.length) { const mine = changed.find(b => b.customer_id === who && active(b)) ?? changed.find(active) ?? changed[0]; day = mine.start.slice(0, 10); }
  seen = new Map(wide.bookings.map(b => [b.id, sign(b)])); const hot = new Set(changed.map(b => b.id));
  for (const y of $('biz').children) y.setAttribute('aria-pressed', y.dataset.biz === business); $('group').textContent = BUSINESSES[business].group;
  $('now').textContent = `${nice(now)}, ${clock(mins(now))}${mins(now) < 720 ? 'am' : 'pm'}`;
  const days = []; for (let d = first; days.length < 10; d = addDay(d, 1)) if (new Date(d + 'T00:00Z').getUTCDay() % 6) days.push(d); if (!days.includes(day)) day = days.find(d => d >= day) ?? days[0];
  $('days').innerHTML = days.map(d => `<button data-d="${d}" aria-pressed="${d === day}">${nice(d).replace(',', '').replace(/ [A-Z]\w+$/, '')}</button>`).join('');
  const list = wide.bookings.filter(b => b.start.startsWith(day)), row = m => 2 + (m - 540) / 30, shifts = wide.shifts.filter(s => s.start.startsWith(day));
  let h = wide.staff.map((s, i) => `<div class="h" style="grid-area:1/${i + 2}">${esc(s.name)}<small>${esc(s.clinic)}</small></div>`).join('');
  for (let m = 540; m < 1020; m += 30) h += `<div class="l" style="grid-row:${row(m)}"></div>` + (m % 60 ? '' : `<div class="t" style="grid-area:${row(m)}/1">${clock(m)}</div>`);
  wide.staff.forEach((s, i) => { for (let m = 540; m < 1020; m += 30) if (!shifts.some(k => k.staff_id === s.id && mins(k.start) <= m && mins(k.end) >= m + 30)) h += `<div class="lunch" style="grid-area:${row(m)}/${i + 2}">${m === 750 ? 'lunch' : 'away'}</div>`; });
  for (const b of list) { if (!active(b) && list.some(o => active(o) && o.staff_id === b.staff_id && o.start < b.end && b.start < o.end)) continue;
    const c = [b.status === 'held' ? 'held' : active(b) ? (b.customer_id === who ? 'mine' : '') : 'gone', hot.has(b.id) ? 'new' : ''].join(' '), col = wide.staff.findIndex(s => s.id === b.staff_id) + 2;
    h += `<button class="${c}" data-b="${b.id}" title="${esc(b.pet)}, ${esc(b.service)}" style="grid-column:${col};grid-row:${row(mins(b.start))}/span ${(mins(b.end) - mins(b.start)) / 30}">${b.status === 'held' ? 'Held: ' : ''}${esc(b.pet)}${b.service_id === 'checkup' ? '' : ', ' + esc(b.service.toLowerCase())}</button>`; }
  if (now.startsWith(day) && mins(now) >= 540 && mins(now) < 1020) h += `<div class="line" style="grid-row:${Math.floor(row(mins(now)))};margin-top:${(mins(now) % 30) * 1.1}px"></div>`;
  $('board').innerHTML = h; drawSteps();
  const show = list.find(b => b.id === picked); $('card').innerHTML = show ? `<b>${esc(show.pet)}</b> (${esc(show.customer)}): ${esc(show.service.toLowerCase())} with ${esc(show.vet)}, ${esc(show.when)}, ${esc(show.clinic)} ${esc(show.room)}. Status: ${esc(show.status.replace('_', '-'))}.${show.status === 'booked' ? ` <button data-in="${show.id}">They arrived</button> <button data-out="${show.id}">Clinic cancels</button>` : ''}` : 'Select a visit for its details. Filled visits belong to the customer shown; dashed ones were cancelled or missed.';
  $('approvals').innerHTML = wide.approvals.map(a => `<div class="note ${a.urgent ? 'urgent' : ''}"><b>${a.urgent ? 'Urgent: ' : ''}${esc(a.customer)}${a.kind === 'refund' ? `, refund ${esc(a.amount)}` : ''}</b>\n${esc(a.reason)}${a.booking ? `\n${esc(a.booking.pet)}, ${esc(a.booking.when)}` : ''}<div>${a.kind === 'refund' ? `<button data-yes="${a.id}">Approve</button><button data-no="${a.id}">Refuse</button>` : `<button data-yes="${a.id}">Mark as dealt with</button>`}</div></div>`).join('') || '<p>Nothing is waiting.</p>';
  const t = (await desk.thread(who)).slice(-14); $('talk').innerHTML = t.map(m => `<p class="${m.from}"><small>${m.from === 'in' ? '' : esc(NAMES[m.agent] ?? m.agent) + ', '}${esc(m.at)}</small>${esc(m.text)}</p>`).join('') || '<small>No messages with this customer yet.</small>'; $('talk').scrollTop = 1e6;
  $('who').innerHTML = people.map(p => `<option value="${p.id}" ${p.id === who ? 'selected' : ''}>${esc(p.name)} (${esc(p.pets)})</option>`).join('');
  $('stories').innerHTML = server ? '' : STORIES[business].map(s => `<button data-s="${s.id}" aria-pressed="${s === story}">${esc(s.name)}</button>`).join('');
  const n = story?.steps[at]; $('next').innerHTML = server || !story ? '' : n ? `<button class="go" id="go">${n.clock ? esc(n.say) : `Send: “${esc(n.say)}”`}</button>` : '<button id="again">Start this example again</button>'; drawOwn();
}
function drawSteps() {
  $('steps').innerHTML = steps.map(s => `<li><b>${esc(NAMES[s.agent] ?? s.agent)}</b><span>${s.tool ? `${esc(s.tool.replaceAll('_', ' '))} ${esc(Object.values(s.args ?? {}).filter(v => v !== '' && v !== 0 && !(Array.isArray(v) && !v.length)).join(', '))}<small class="small">${esc(s.did)}</small>` : esc(s.did)}</span></li>`).join('') || '<li class="none">Nothing yet. Send a message above.</li>';
}
function drawOwn() { const ok = server || !!sampler; $('text').disabled = $('send').disabled = !ok || busy; $('ownnote').textContent = server ? '' : ok ? 'Claude reads what you write here. The examples replay saved answers from a small open model.' : 'Needs Claude, so it works only when this page is open in claude.ai. The examples work anywhere.'; }

// ---- doing things
async function act(f, jump = true) {
  if (busy) return; busy = true; for (const b of document.querySelectorAll('button')) b.disabled = true;
  try { await f(); $('wait').textContent = ''; } catch (e) { $('wait').textContent = e.code === 'not_saved' ? 'You changed something, so the saved answers no longer fit. Start the example again, or open this page in claude.ai to let Claude answer.' : e.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : `That did not work: ${e.message ?? e.code}`; console.error(e); }
  busy = false; for (const b of document.querySelectorAll('button')) b.disabled = false; await draw(jump);
}
async function send(id, text) { who = id; steps = []; $('wait').textContent = 'The agents are working…'; await desk.receive(id, text); await draw(false); for (const b of document.querySelectorAll('button')) b.disabled = true; await desk.answerOne(); }
const begin = s => act(async () => { story = s; at = 0; steps = []; seen = new Map(); day = '2027-02-17'; picked = null; await fresh(); who = s.steps.find(t => t.who).who; }, false);
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.biz) { business = d.biz; history.replaceState(null, '', '#' + business); begin(STORIES[business][0]); } else if (d.s) begin(STORIES[business].find(s => s.id === d.s)); else if (b.id === 'again') begin(story); else if (d.d) { day = d.d; draw(false); } else if (d.b) { picked = +d.b; draw(false); }
  else if (d.yes || d.no) act(() => desk.decide(+(d.yes ?? d.no), !!d.yes, 'you')); else if (d.in) act(() => desk.checkIn(+d.in)); else if (d.out) act(() => desk.clinicCancel(+d.out));
  else if (b.id === 'go') act(async () => { const t = story.steps[at]; if (t.clock) { steps = []; await desk.setClock(t.clock); steps = [{ agent: 'noshow', did: 'Closed every visit that nobody came to, 15 minutes after it was due, and wrote to the customer. No model was used.' }]; } else await send(t.who === 'x' ? x : t.who, t.say); at++; });
  else if (b.id === 'plus30' || b.id === 'plusday') act(async () => { const n = (await desk.board(day, day)).now; await desk.setClock(b.id === 'plusday' ? addDay(n, 1) + ' 08:30' : n.slice(0, 11) + `${String(Math.floor((mins(n) + 30) / 60) % 24).padStart(2, '0')}:${String((mins(n) + 30) % 60).padStart(2, '0')}`); }, false);
  else if (b.id === 'race') race(); });
$('who').addEventListener('change', e => { who = +e.target.value; draw(false); });
$('own').addEventListener('submit', e => { e.preventDefault(); const t = $('text').value.trim(); if (t) act(async () => { await send(who, t); $('text').value = ''; }); });

// Both lanes run for real, side by side, in the database in this tab.
async function race() { await act(async () => {
  const dots = a => a.map(y => `<i class="${y ? 'yes' : ''}"></i>`).join(''), pets = (await desk.sql(null, 'select id, customer_id from pets where id > 11 order by id', [])).rows, f = (await desk.sql(null, `select staff_id, to_char(starts, 'YYYY-MM-DD HH24:MI') as t from free_times('checkup', '2027-03-01', '2027-03-12', null, null, null, null, null, null, 60) order by random() limit 1`, [])).rows[0];
  await desk.sql(null, 'create temp table if not exists plain (at text)', []); await desk.sql(null, 'truncate plain', []); const tag = Math.random().toString(36).slice(2);
  const a = await Promise.all(Array.from({ length: 40 }, async () => { const r = await desk.sql(null, 'select 1 from plain where at = $1', [f.t]); if (r.rows.length) return false; await desk.sql(null, 'insert into plain values ($1)', [f.t]); return true; }));
  const b = await Promise.all(Array.from({ length: 40 }, async (_, i) => { const p = pets[i % pets.length]; return (await desk.call('booking', 'book', p.customer_id, p.id, 'checkup', f.staff_id, f.t, `race:${tag}:${i}`)).ok; }));
  const n = k => k.filter(Boolean).length; $('plain').innerHTML = dots(a); $('ours').innerHTML = dots(b); $('plainsay').textContent = `${n(a)} people were told they have the time.`; $('oursay').textContent = `${n(b)} person was told yes. The other ${40 - n(b)} were told it is taken.`;
}, false); }

// ---- results
{ const R = RESULTS, r = R.race, s = R.soak, M = R.messages; $('plain').innerHTML = $('ours').innerHTML = '<i></i>'.repeat(40);
  $('racefact').textContent = `On a full Postgres with ${r.at_once} connections and ${r.requests.toLocaleString()} requests for ${r.slots} times, looking first double booked ${r.plain.double_booked} of the ${r.slots}. This desk double booked ${r.desk.double_booked}.`;
  if (M) { $('resulthead').textContent = `${M.specialists.right} of ${M.total} new messages ended exactly right`; $('kinds').innerHTML = M.kinds.map(k => `<div class="bar"><b>${esc(k.name)}</b><i style="width:${k.specialists / k.total * 100}%"></i><span>${k.specialists} of ${k.total}</span><i class="one" style="width:${k.one / k.total * 100}%"></i><span>${k.one} of ${k.total}</span></div>`).join('') + '<p class="small">Top bar: separate agents. Lower bar: one agent with every tool.</p>';
    $('resultsay').textContent = M.say + (M.dental ? ` The same agents then ran a dental practice: ${M.dental.right} of ${M.dental.total} other new messages ended exactly right. ${M.dental.note ?? ''}` : ''); $('misses').innerHTML = M.misses.map(m => `<p><b>${esc(m.ask)}</b>\n${esc(m.what)}</p>`).join(''); }
  $('soakhead').textContent = `${s.messages.toLocaleString()} messages while workers were being killed`; $('soaksay').textContent = `${s.workers} copies of the desk shared one Postgres for ${s.seconds} seconds, and one was killed about every second, ${s.kills} times in all. A simple stand-in took the model's place. Afterwards, every check for clashes, lost messages, double payments and double refunds found nothing.`;
  $('soak').innerHTML = [[s.did.booked, 'booked by message'], [s.did.moved, 'moved'], [s.did.cancelled, 'cancelled'], [s.did.offered, 'waitlist offers'], [s.did.refunds, 'refunds'], [Object.values(s.broken).reduce((a, b) => a + b, 0), 'broken rules']].map(([n, t]) => `<div><b>${n.toLocaleString()}</b>${t}</div>`).join('');
  $('roles').innerHTML = [['Front desk', 'Yes, except for emergencies', 'Read messages and split them into jobs', 'Emergency words go straight to staff'], ['Booking', 'Yes', 'Find times, book', 'The customer named or accepted that time'], ['Changes', 'Yes', 'Move or cancel that customer’s visits', 'The customer wrote that they want to cancel; 2 hours’ notice to move'], ['Waitlist', 'To read wishes. Offers use rules', 'Hold a freed time for 30 minutes, first come first served', 'One offer per person, never the same time twice'], ['No-shows', 'No', 'Send reminders, close missed visits after 15 minutes', 'Two missed visits in a year go to staff'], ['Refunds', 'To read reasons. Amounts use rules', 'Refund by notice given: all, half or none', 'Over $150, or outside the rules, staff decide']].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join(''); }

try { await (server ? openServer() : openLocal()); $('biz').hidden = server; story = server ? null : STORIES[business][0]; who = story ? story.steps[0].who : 1; for (const i of ['plus30', 'plusday', 'who', 'race']) $(i).disabled = false; for (const y of $('biz').children) y.disabled = false; if (server) { document.querySelector('.race').hidden = true; setInterval(() => busy || document.activeElement === $('who') || draw(false).catch(() => {}), 5000); } $('wait').textContent = ''; await draw(false); }
catch (e) { console.error(e); $('wait').textContent = `The desk could not start: ${e.message}`; }

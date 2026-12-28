import * as E from './engine.js';
import { seed } from './data.js';

const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const day = d => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }); };
const FIELDS = ['who', 'dataset', 'purpose', 'shape', 'community'];
const DATES = ['2026-03-02', '2026-06-02', '2026-10-02', '2027-04-02'];

let state, picked = null, spoilt = null, receipts = {};

const LANES = [
  { title: 'Released', says: () => $('shape').value === 'counts' ? 'counted, never shown singly' : 'in full', holds: ['full', 'counted'] },
  { title: 'Released, blurred', says: () => 'exact place, name or date taken out', holds: ['reduced'] },
  { title: 'Waiting', says: () => 'until the community answers', holds: ['ask'] },
  { title: 'Held back', says: () => 'refused, or the count is too small', holds: ['no', 'small'] },
];

const options = (id, list) => { $(id).innerHTML = list.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''); };
const request = () => ({ who: $('who').value, dataset: $('dataset').value, purpose: $('purpose').value, shape: $('shape').value, giveBack: $('giveBack').checked });
const community = id => state.communities[id].name;
const guardian = () => Object.keys(state.people).find(p => state.people[p].guardian && state.people[p].community === $('community').value);
const place = (a) => a ?? 'not shown';

function draw() {
  const req = request(), d = E.decide(state, req), told = E.reply(state, req, d);
  const mark = r => r.communities.length > 1 ? 'both' : r.communities[0];

  $('lanes').innerHTML = LANES.map(l => {
    const mine = d.items.filter(i => l.holds.includes(i.lane));
    return `<div class="lane"><b>${mine.length}</b><h3>${l.title}</h3><span class="s">${l.says()}</span><div class="dots">${mine.map(i =>
      `<button type="button" class="dot" data-id="${esc(i.rec.id)}" aria-pressed="${picked === i.rec.id}" aria-label="${esc(i.rec.id)}, ${esc(i.rec.communities.map(community).join(' and '))}"><i class="${mark(i.rec)}"></i></button>`).join('')}</div></div>`;
  }).join('');
  drawWhy(d);

  // Left: what this pipeline gives
  $('n1').textContent = req.shape === 'counts' ? plural(d.rows.length, 'count') : plural(d.rows.length, 'record');
  const cols = [...new Set(d.rows.flatMap(r => Object.keys(r)))];
  const names = { area: 'Area', date: 'Date', value: 'Value', lat: 'Lat', lon: 'Lon', person: 'Person', note: 'Note', year: 'Year', count: 'Count' };
  $('rows').innerHTML = d.rows.length ? `<table><thead><tr>${cols.map(c => `<th>${names[c]}</th>`).join('')}</tr></thead><tbody>${d.rows.slice(0, 6).map(r =>
    `<tr>${cols.map(c => `<td>${c in r ? esc(place(r[c])) : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>${d.rows.length > 6 ? `<p class="quiet">and ${d.rows.length - 6} more</p>` : ''}` : '';
  $('told').innerHTML = `<ul>${told.reasons.map(r => `<li>${esc(community(r.community))}: ${esc(E.REASONS[r.why].text)}. Contact ${esc(r.contact)}</li>`).join('')}</ul><p class="quiet">${esc(told.note)}</p>`;

  // Right: role-based access
  const role = E.roleBased(state, req), byId = new Map(d.items.map(i => [i.rec.id, i]));
  const bad = role.filter(r => byId.get(r.id).effect !== 'yes').length;
  $('n2').textContent = plural(role.length, 'full record');
  $('role').textContent = role.length
    ? `It checks one thing: may this role open this dataset? Then it hands over every exact place, name and note. ${bad ? `The communities have not agreed to this use for ${bad} of them.` : 'Here the communities agreed to this use of all of them, though not always in this much detail.'}`
    : `This role can't open this dataset${d.used.length ? ', even though the communities agreed to this use' : ''}.`;
  drawDesk();
}

function drawWhy(d) {
  const i = d.items.find(x => x.rec.id === picked);
  if (!i) { $('why').textContent = 'Pick a dot to see why it landed there.'; return; }
  const seen = { exact: 'exact place shown', area: 'only the area shown', hidden: 'place hidden' };
  const lines = i.by.map(a => {
    const name = a.community ? community(a.community) : 'This record';
    if (a.effect === 'yes') return `${name}: yes${a.insider ? ', this is its own data' : ''} (${seen[a.location]}, ${a.named ? 'name shown' : 'no name'})`;
    return `${name}: ${E.REASONS[a.why].text} (CARE ${E.REASONS[a.why].care})`;
  });
  if (i.lane === 'small') lines.push(`Too few records share its count, so it is left out. The smallest count allowed is ${i.minGroup}.`);
  if (i.by.length > 1) lines.push('Two communities share this record, so the stricter answer wins.');
  $('why').innerHTML = `<b>${esc(state.datasets[i.rec.dataset].name)}, ${esc(i.rec.id)}</b><ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
}

function drawDesk() {
  const c = $('community').value, dataset = $('dataset').value, chain = state.logs[c];
  const line = p => `${state.people[p.who].name}: ${state.datasets[p.dataset].name.toLowerCase()}, ${E.PURPOSES[p.purpose].toLowerCase()}, ${p.shape === 'counts' ? 'counts only' : 'single records'}`;
  const waiting = state.pending.filter(p => p.community === c);
  $('pending').innerHTML = waiting.map(p => `<li><div>${esc(line(p))}</div><span><button type="button" class="main" data-yes="${p.id}">Approve</button> <button type="button" data-no="${p.id}">Decline</button></span></li>`).join('')
    || '<li class="quiet">Nothing yet. Send a request that lands in Waiting.</li>';

  const mine = [...state.releases, ...state.products].filter(r => r.communities.includes(c)).reverse();
  $('out').innerHTML = mine.map(r => {
    const owed = r.owes?.find(o => o.community === c && !o.done);
    const gone = r.recalled ? `<span class="warn">Recalled: ${esc(r.recalled.why)}</span>` : `use until ${day(r.until)}`;
    const own = r.recordIds?.filter(id => state.records.find(x => x.id === id).communities.includes(c));
    const buttons = [
      !r.recalled && r.until >= state.today && `<button type="button" data-make="${r.id}">Make something from it</button>`,
      own && !r.recalled && `<button type="button" data-take="${r.id}">Withdraw one record</button>`,
      owed && `<button type="button" data-report="${r.id}">Report received</button>`,
    ].filter(Boolean).join(' ');
    return `<li><div><b>${esc(r.id)}</b> ${r.name ? esc(`${r.name}, made from ${r.from.join(', ')}`) : esc(line(r))}<br><span class="quiet">${gone}${owed ? `, report due ${day(owed.due)}${owed.due < state.today ? ' <span class="warn">overdue</span>' : ''}` : ''}</span></div><span>${buttons}</span></li>`;
  }).join('') || '<li class="quiet">Nothing yet. Send a request to release some.</li>';

  const rule = state.rules[c][dataset];
  $('rulesFor').textContent = `${community(c)}'s rules for ${state.datasets[dataset].name.toLowerCase()}`;
  const pick = (key, label, value, list) => `<label>${esc(label)}<select data-rule="${key}" id="rule-${key}">${list.map(([v, t]) => `<option value="${v}"${String(value) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const yn = [['true', 'Yes'], ['false', 'No']];
  $('rules').innerHTML = Object.entries(E.PURPOSES).map(([p, t]) => pick(`purposes-${p}`, t, rule.purposes[p] ?? 'ask', [['yes', 'Yes'], ['ask', 'Ask us'], ['no', 'No']])).join('')
    + pick('location', 'Place shown to outsiders', rule.location, [['exact', 'Exact'], ['area', 'Area only'], ['hidden', 'Hidden']])
    + pick('names', 'Names shown to', rule.names, [['outsiders', 'Anyone allowed in'], ['insiders', 'Community only'], ['never', 'Nobody']])
    + pick('countsOnly', 'Counts only', rule.countsOnly, yn) + pick('giveBack', 'Report back needed', rule.giveBack, yn)
    + pick('secret', 'Hide that it exists', rule.secret, yn);

  const bad = E.verifyLog(chain, receipts[c]);
  $('logSay').innerHTML = !chain.length ? 'Empty until someone asks for this community\'s data.'
    : bad ? `<span class="warn">Line ${bad} doesn't match its hash. Someone has changed this log.</span>` : `${plural(chain.length, 'line')}, all intact. Each line's hash includes the one before it.`;
  $('tamper').disabled = !chain.length || !!spoilt; $('mend').disabled = spoilt?.c !== c;
  $('log').innerHTML = chain.map(l => `<tr><td>${l.n}</td><td>${day(l.date)}</td><td>${esc(logText(l))}</td><td><code>${l.hash.slice(0, 10)}</code></td></tr>`).reverse().join('');
}

function logText({ event, detail: x }) {
  const who = x.who && state.people[x.who].name, data = x.dataset && state.datasets[x.dataset].name.toLowerCase();
  if (event === 'request') return `${who} asked for ${data} (${E.PURPOSES[x.purpose].toLowerCase()}). ${x.released} of our ${x.of} records used.`;
  if (event === 'approved' || event === 'declined') return `We ${event} ${who}: ${data}, ${E.PURPOSES[x.purpose].toLowerCase()}`;
  if (event === 'rule changed') return `We changed a rule for ${data}: ${Object.keys(x.change).join(', ')}`;
  if (event === 'withdrawn') return `${plural(x.records, 'record')} withdrawn`;
  if (event === 'recalled') return `${x.item} recalled: ${x.why}`;
  if (event === 'made from your data') return `${x.name} (${x.product}) was made from ${x.from.join(', ')}`;
  return `Report received for ${x.release}`;
}

const say = t => { $('say').textContent = t; };
function act(fn) {
  if (spoilt) mend();
  try { say(fn() ?? ''); } catch (e) { say(e.message); }
  for (const c in state.logs) receipts[c] = E.receiptFor(state.logs[c]);
  draw();
}
function mend() { state.logs[spoilt.c][0].detail = spoilt.detail; spoilt = null; }

$('ask').addEventListener('submit', e => {
  e.preventDefault();
  act(() => {
    const { release, decision } = E.submit(state, request());
    const waiting = decision.items.filter(i => i.effect === 'ask').flatMap(i => i.by.filter(a => a.effect === 'ask').map(a => a.community));
    if (waiting.length) $('community').value = waiting[0];
    const asked = [...new Set(waiting)].map(community).join(' and ');
    return `${release ? `${release.id} sent, using ${plural(release.recordIds.length, 'record')}.` : 'Nothing was released.'}${asked ? ` ${asked} will be asked about the rest, at the community's desk below.` : ''}`;
  });
});
for (const id of ['who', 'dataset', 'purpose', 'shape', 'giveBack', 'community']) $(id).addEventListener('change', () => { say(''); if (id !== 'community') picked = null; draw(); });
$('today').addEventListener('change', () => act(() => { state.today = $('today').value; return `The date is now ${day(state.today)}.`; }));
$('lanes').addEventListener('click', e => {
  const b = e.target.closest('.dot');
  if (!b) return;
  picked = b.dataset.id;
  drawWhy(E.decide(state, request()));
  for (const x of document.querySelectorAll('.dot')) x.setAttribute('aria-pressed', x === b);
});
$('pending').addEventListener('click', e => {
  const { yes, no } = e.target.dataset;
  if (yes || no) act(() => { E.resolve(state, guardian(), yes ?? no, !!yes); return yes ? 'Approved. Send the request again to release the records.' : 'Declined.'; });
});
$('out').addEventListener('click', e => {
  const { make, take, report } = e.target.dataset, c = $('community').value;
  if (make) act(() => `${E.registerProduct(state, { name: 'New dataset', from: [make] }).id} was made from ${make}. It keeps the same purpose and end date.`);
  if (take) act(() => {
    const id = state.releases.find(r => r.id === take).recordIds.find(x => { const r = state.records.find(y => y.id === x); return !r.withdrawn && r.communities.includes(c); });
    return `${id} withdrawn. Recalled: ${E.withdraw(state, { guardian: guardian() }, [id]).map(x => x.id).join(', ')}.`;
  });
  if (report) act(() => { E.reportBack(state, report, c); return 'Report received.'; });
});
$('rules').addEventListener('change', e => {
  const key = e.target.dataset.rule, v = e.target.value, c = $('community').value, dataset = $('dataset').value;
  const value = v === 'true' ? true : v === 'false' ? false : v;
  act(() => {
    const change = key.startsWith('purposes-') ? { purposes: { ...state.rules[c][dataset].purposes, [key.slice(9)]: value } } : { [key]: value };
    const hit = E.setRule(state, guardian(), c, dataset, change);
    return `Rule changed.${hit.length ? ` Recalled: ${hit.map(x => x.id).join(', ')}.` : ''}`;
  });
  $(`rule-${key}`).focus();
});
$('tamper').addEventListener('click', () => {
  const c = $('community').value, first = state.logs[c][0];
  spoilt = { c, detail: first.detail };
  first.detail = { ...first.detail, released: first.detail.released + 1 };
  drawDesk();
});
$('mend').addEventListener('click', () => { mend(); drawDesk(); });
$('reset').addEventListener('click', () => { start({}); say('Started over.'); });

function start(data) {
  state = data?.state ?? E.createState(seed());
  picked = null; spoilt = null;
  options('who', Object.entries(state.people).map(([k, p]) => [k, p.name]));
  options('dataset', Object.entries(state.datasets).map(([k, d]) => [k, d.name]));
  options('purpose', Object.entries(E.PURPOSES));
  options('community', Object.entries(state.communities).map(([k, c]) => [k, c.name]));
  options('today', DATES.map(d => [d, day(d)]));
  const form = data?.form ?? { who: 'university', dataset: 'gathering', purpose: 'research', shape: 'records', community: 'heron', giveBack: true };
  for (const f of FIELDS) $(f).value = form[f];
  $('giveBack').checked = form.giveBack; $('today').value = state.today;
  $('key').innerHTML = Object.entries(state.communities).map(([k, c]) => `<span><i class="${k}"></i>${esc(c.name)}</span>`).join('') + '<span><i class="both"></i>Shared by two</span>';
  for (const c in state.logs) receipts[c] = E.receiptFor(state.logs[c]);
  draw();
}

const hot = window.claude?.hot;
hot?.snapshot(() => {
  const s = structuredClone(state);
  if (spoilt) s.logs[spoilt.c][0].detail = spoilt.detail;
  return { state: s, form: { ...Object.fromEntries(FIELDS.map(f => [f, $(f).value])), giveBack: $('giveBack').checked } };
});
if (hot?.ready) hot.ready(start); else start(hot?.data);

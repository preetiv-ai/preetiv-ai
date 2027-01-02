// The staff desk. A call comes from a recording, this page's microphone or keyboard, or (when the server runs) a phone line.
import { read } from './form.js';
import { caseOf, cleanEdits } from './case.js';
import { hideCards } from './find.js';
import { FORMS } from './forms/index.js';
import { CALLS } from './calls/calls.js';
import { showResults } from './results.js';

const $ = (id) => document.getElementById(id), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const LIGHT = 'light' in document.documentElement.dataset;     // a copy without the speech model: no microphone
const S = { mode: 'recorded', call: null, pin: null, filed: new Map(), phone: new Map(), desk: false, role: 'caller', form: 'council', note: '' };
const audio = new Audio(); audio.preload = 'auto';
const HOW = { missing: 'Not heard yet', heard: 'Heard once', confirmed: 'Heard more than once', check: 'Two different answers', typed: 'Entered by staff' };
const KIND = { ask: 'Ask next', wait: 'Just asked', check: 'Clear this up', readback: 'Worth reading back', done: 'Ready' };

// Where each call stands: the turns heard by now.
const turnsNow = () => S.mode === 'recorded' ? S.call.turns.filter((t) => t.shown <= S.at) : S.call.turns;
const shownCall = () => ({ ...S.call, turns: turnsNow() });
const form = () => FORMS[S.call.form];

function pickRecorded(c) { audio.pause(); audio.src = `calls/${c.id}.mp3`; S.call = { ...c, form: 'bank', edits: {} }; S.at = 0; S.pin = null; S.note = ''; boxesFor = null; all(); }
function blank(name) { S.form = name; S.call = { id: 'talk-' + Date.now(), form: name, turns: [], edits: {} }; S.pin = null; S.note = ''; boxesFor = null; all(); }

function modes() {
  const list = [['recorded', 'Recorded calls'], ['talk', LIGHT ? 'Type a call' : 'Speak or type'], ...(S.desk ? [['phone', 'Phone line']] : [])];
  $('modes').innerHTML = list.map(([id, name]) => `<button id="mode-${id}" data-mode="${id}" aria-pressed="${S.mode === id}">${name}</button>`).join('');
}
$('modes').onclick = (e) => { const m = e.target.dataset.mode; if (!m || m === S.mode) return; stopMic(); audio.pause(); S.mode = m; if (m === 'recorded') pickRecorded(CALLS[0]); else if (m === 'talk') blank(S.form); else { S.call = [...S.phone.values()][0] ?? { id: '', form: 'bank', turns: [], edits: {} }; S.pin = null; boxesFor = null; all(); } };

function picks() {
  const b = (id, on, name, small) => `<button id="pick-${esc(id)}" data-pick="${esc(id)}" aria-pressed="${on}">${esc(name)}<small>${esc(small)}</small></button>`;
  $('picks').innerHTML = S.mode === 'recorded' ? CALLS.map((c) => b(c.id, c.id === S.call.id, c.name, c.about)).join('')
    : S.mode === 'talk' ? Object.values(FORMS).map((f) => b(f.id, f.id === S.call.form, f.org, f.name)).join('')
    : [...S.phone.values()].slice(0, 6).map((c) => b(c.id, c.id === S.call.id, c.filed ? `Case ${c.filed}` : c.over ? 'Ended, not filed' : 'On the line', new Date(c.began).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))).join('') || '<p>No calls yet. Ring the phone line to see one here.</p>';
}
$('picks').onclick = (e) => { const id = e.target.closest('[data-pick]')?.dataset.pick; if (!id) return; if (S.mode === 'recorded') pickRecorded(CALLS.find((c) => c.id === id)); else if (S.mode === 'talk') { stopMic(); blank(id); } else { S.call = S.phone.get(id); S.pin = null; boxesFor = null; all(); } };

const length = () => Math.max(20, S.mode === 'recorded' ? S.call.length : (S.call.turns.at(-1)?.end ?? 0) + 5);
function lanes() {
  const box = $('lanes'), all = S.call.turns; if (S.mode === 'talk' && !all.length) return void (box.innerHTML = '');
  const n = length(), now = turnsNow().length, mark = new Set(marked());
  box.style.setProperty('--tick', 10 / n);
  box.innerHTML = '<span>Caller</span><span>Staff</span>' + all.map((t) => { const i = turnsNow().indexOf(t); return `<i class="${t.who}${i < 0 ? ' later' : mark.has(i) ? ' source' : ''}" style="left:${t.start / n * 100}%;width:${Math.max(.3, (t.end - t.start) / n * 100)}%"></i>`; }).join('') + (S.mode === 'recorded' ? `<b id="head" style="left:${S.at / n * 100}%"></b>` : '');
  box.setAttribute('aria-label', `${now} of ${all.length} things said so far`);
}
$('lanes').onclick = (e) => { if (S.mode !== 'recorded') return; const r = $('lanes').getBoundingClientRect(); seek((e.clientX - r.left) / r.width * S.call.length); };
function seek(t) { S.at = Math.max(0, Math.min(S.call.length, t)); audio.currentTime = Math.min(S.at, audio.duration || S.at); update(); }

function controls() {
  const c = $('controls');
  if (S.mode === 'recorded') {
    c.innerHTML = `<button id="play" class="main">Play the call</button><button id="fast" aria-pressed="${audio.playbackRate > 1}">Double speed</button><button id="whole">Skip to the end</button><output id="clock"></output>`;
    $('play').onclick = () => { if (audio.paused) { if (S.at >= S.call.length - .2) { S.call.edits = {}; S.filed.delete(S.call.id); seek(0); } audio.play().catch(() => { S.note = 'The sound could not start. Use “Skip to the end”.'; update(); }); } else audio.pause(); };
    $('fast').onclick = (e) => { audio.playbackRate = audio.playbackRate > 1 ? 1 : 2; e.target.setAttribute('aria-pressed', audio.playbackRate > 1); };
    $('whole').onclick = () => { audio.pause(); seek(S.call.length); };
  } else if (S.mode === 'talk') {
    c.innerHTML = `${LIGHT ? '' : `<button id="mic">${mic ? 'Stop the microphone' : 'Use the microphone'}</button>`}<button data-role="caller" id="as-caller" aria-pressed="${S.role === 'caller'}">I am the caller</button><button data-role="staff" id="as-staff" aria-pressed="${S.role === 'staff'}">I am staff</button><input type="text" id="line" placeholder="${LIGHT ? 'Type' : 'Or type'} what is said, then press Enter" aria-label="Type what is said"><button id="again">Start over</button><p id="micnote">${esc(S.mic ?? (LIGHT ? 'Play both parts: switch between caller and staff as you go.' : 'Play both parts: switch between caller and staff as you go. The first use of the microphone downloads 78 MB. Your voice stays in this browser.'))}</p>`;
    if ($('mic')) $('mic').onclick = toggleMic; $('again').onclick = () => blank(S.call.form);
    for (const b of c.querySelectorAll('[data-role]')) b.onclick = () => role(b.dataset.role);
    $('line').onkeydown = (e) => { if (e.key !== 'Enter' || !e.target.value.trim()) return; const at = (S.call.turns.at(-1)?.end ?? 0) + .5; hear({ who: S.role, start: at, end: at + e.target.value.length / 14, text: e.target.value.trim() }); e.target.value = ''; };
  } else c.innerHTML = '';
}
function role(r) { const old = S.role; S.role = r; for (const b of document.querySelectorAll('[data-role]')) b.setAttribute('aria-pressed', b.dataset.role === r); if (mic && old !== r) worker.postMessage({ end: old }); }
function hear(t) { S.call.turns.push({ ...t, text: hideCards(t.text) }); update(); }

// Microphone
let mic = null, worker = null, ready = null;
const note = (t) => { S.mic = t; if ($('micnote')) $('micnote').textContent = t; };
function hire() {
  return (ready ??= new Promise((ok, no) => {
    worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
    worker.onerror = () => no(new Error('The speech model could not start in this browser.'));
    worker.onmessage = ({ data: d }) => {
      if (d.share !== undefined) note(d.share < 1 ? `Downloading the speech model: ${Math.round(d.share * 100)}%` : 'Starting the speech model');
      if (d.ready) ok(); if (d.error) { no(new Error(d.error)); note('The speech model stopped: ' + d.error); }
      if (d.busy) note('Working out the words');
      if ('said' in d) { if (mic) note('Listening. Pause after each sentence.'); if (d.said && S.mode === 'talk') { const at = S.call.turns.at(-1)?.end ?? 0; hear({ ...d.said, start: Math.max(at, 0) + .3, end: Math.max(at, 0) + .3 + d.said.end - d.said.start }); } }
    };
    worker.postMessage({ load: true });
  }).catch((e) => { ready = null; throw e; }));
}
async function toggleMic() {
  if (mic) { worker.postMessage({ end: S.role }); stopMic(); return controls(); }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } }); mic = { stream }; $('mic').textContent = 'Stop the microphone';
    await hire(); if (!mic) return;
    const ctx = (mic.ctx = new AudioContext()); await ctx.audioWorklet.addModule(new URL('mic.js', import.meta.url));
    const node = new AudioWorkletNode(ctx, 'mic'); node.port.onmessage = ({ data }) => worker.postMessage({ frame: data, who: S.role }); ctx.createMediaStreamSource(stream).connect(node);
    note('Listening. Pause after each sentence.');
  } catch (e) { stopMic(); controls(); note(['NotAllowedError', 'NotFoundError'].includes(e.name) || !navigator.mediaDevices ? 'No microphone is available here. You can type the call instead.' : e.message); }
}
function stopMic() { if (!mic) return; mic.stream.getTracks().forEach((t) => t.stop()); mic.ctx?.close(); mic = null; note('The microphone is off.'); }

// Form
let boxesFor = null, before = {};
const result = () => read(form(), turnsNow(), S.call.edits);
const marked = () => S.pin && S.now ? (S.pin === 'request' ? [S.now.request.turn] : S.now.fields.find((f) => f.id === S.pin)?.turns ?? []).filter((i) => i != null) : [];
function boxes(r) {
  const F = form(), key = S.call.id + (r.request.value ?? '') + S.call.form, options = (o, none) => `<option value="">${none}</option>` + Object.entries(o).map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
  $('formname').textContent = `${F.org}: ${F.name.toLowerCase()}`;
  if (boxesFor !== key) {                            // the boxes change only when the kind of request does
    boxesFor = key; before = {};
    $('boxes').innerHTML = `<div class="box wide" data-box="request"><label for="f-request">What the call is about</label><select id="f-request">${options(Object.fromEntries(Object.entries(F.requests).map(([k, v]) => [k, v.name])), '')}</select><p class="how"></p></div>` + r.fields.map((f) => { const d = F.fields[f.id];
      return `<div class="box${d.type === 'text' ? ' wide' : ''}" data-box="${f.id}"><label for="f-${f.id}">${esc(f.label)}</label>${d.type === 'choice' ? `<select id="f-${f.id}">${options(Object.fromEntries(Object.keys(d.options).map((k) => [k, k[0].toUpperCase() + k.slice(1)])), '')}</select>` : d.type === 'yesno' ? `<select id="f-${f.id}">${options({ Yes: 'Yes', No: 'No' }, '')}</select>` : `<input id="f-${f.id}" autocomplete="off">`}<p class="how"></p></div>`; }).join('');
  }
  for (const f of [{ id: 'request', ...r.request, shown: r.request.value ?? '' }, ...r.fields]) {
    const box = $('boxes').querySelector(`[data-box="${f.id}"]`), input = box.querySelector('input,select'), d = F.fields[f.id];
    const value = input.tagName === 'SELECT' ? f.value ?? '' : f.shown ?? '';
    if (document.activeElement !== input || input.tagName === 'SELECT') input.value = value;
    input.disabled = filedAs() !== null;
    box.className = `box ${f.status}${d?.type === 'text' || f.id === 'request' ? ' wide' : ''}${before[f.id] !== undefined && before[f.id] !== value && value && f.status !== 'typed' ? ' fresh' : ''}`; before[f.id] = value;
    const other = f.status === 'check' && f.others?.length && f.id !== 'request' ? f.others[0] : null;
    const text = f.clash ? 'Same as the other account' : f.problem ?? (f.status === 'missing' && f.part ? `Only ${f.part.value} so far` : f.status === 'heard' && f.model ? 'Found by the model' : HOW[f.status]);
    box.querySelector('.how').innerHTML = `<span>${esc(text)}</span>` + (other ? `<button type="button" data-use="${f.id}" data-value="${esc(f.value)}">Keep this</button><button type="button" data-use="${f.id}" data-value="${esc(other)}">Use ${esc(other)}</button>` : '') + (f.status !== 'missing' && f.status !== 'typed' ? `<button type="button" data-pin="${f.id}" aria-pressed="${S.pin === f.id}">${S.pin === f.id ? 'Hide words' : 'Show words'}</button>` : f.status === 'typed' ? `<button type="button" data-undo="${f.id}">Undo</button>` : '');
  }
}
const filedAs = () => S.mode === 'phone' ? S.call.filed ?? null : S.filed.get(S.call.id)?.number ?? null;
$('boxes').onchange = (e) => { const id = e.target.closest('[data-box]').dataset.box; edit(id, e.target.value); };
$('boxes').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pin) { S.pin = S.pin === b.dataset.pin ? null : b.dataset.pin; update(); $('turns').querySelector('.source')?.scrollIntoView({ block: 'nearest' }); } else if (b.dataset.use) edit(b.dataset.use, b.dataset.value); else edit(b.dataset.undo, undefined); };
async function edit(id, value) {
  const change = id === 'request' ? { request: value } : { fields: { [id]: value ?? null } };
  if (S.mode === 'phone') return post('edit', change);
  const e = S.call.edits;
  if (value === undefined) { if (id === 'request') delete e.request; else delete e.fields[id]; } else { const c = cleanEdits(form(), change); S.call.edits = { ...e, ...c, fields: { ...e.fields, ...c.fields } }; if (id === 'request' && !value) delete S.call.edits.request; }
  update();
}
async function post(what, body) {
  S.note = ''; let r;
  try { r = await fetch(`/api/calls/${S.call.id}/${what}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, who: $('who').value }) }); const d = await r.json(); if (!r.ok) S.note = d.error; } catch { S.note = 'The server did not answer. Nothing was changed.'; }
  update();
}

$('approve').innerHTML = '<input id="who" autocomplete="name" placeholder="Your name" aria-label="Your name"><button class="main" id="file">Approve and file</button><p id="why"></p>';
$('approve').onsubmit = (e) => {
  e.preventDefault(); const made = caseOf(form(), shownCall()); if (!made.ready) return;
  if (!$('who').value.trim()) { S.note = 'Enter your name, so the record shows who approved it.'; update(); return $('who').focus(); }
  if (S.mode === 'phone') return post('approve', { seen: made.digest });
  S.filed.set(S.call.id, { number: 1000 + S.filed.size + 1, body: { approver: $('who').value.trim(), at: new Date().toISOString(), ...made.body } }); S.note = ''; update();
};
function approval(r) {
  const n = filedAs(), wait = r.fields.filter((f) => f.status === 'missing').length, check = r.fields.filter((f) => f.status === 'check').length + (r.request.status === 'check'), once = r.fields.filter((f) => f.status === 'heard').length;
  $('approve').hidden = n !== null; $('approve').style.display = n === null ? '' : 'none'; $('file').disabled = !r.ready;
  $('why').textContent = S.note || (r.ready ? (once ? `${once} ${once === 1 ? 'box was' : 'boxes were'} heard only once. Look at ${once === 1 ? 'it' : 'them'} before you approve.` : 'Nothing is filed until you approve it.') : !r.request.value ? 'The form appears once the reason for the call is known.' : `Before you can approve: ${[wait && `${wait} empty`, check && `${check} to clear up`].filter(Boolean).join(', ')}.`);
  const f = S.filed.get(S.call.id);
  $('filed').innerHTML = n === null ? '' : `<h3>Filed as case ${n}</h3><p>${S.mode === 'phone' ? 'Saved by the server with the words behind each value.' : 'This page only shows what would be filed. Run the server to keep cases.'}</p>${f ? `<pre tabindex="0">${esc(JSON.stringify(f.body, null, 2))}</pre>` : ''}`;
}
function said() {
  const list = turnsNow(), mark = new Set(marked()), box = $('turns'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = list.map((t, i) => `<li class="${mark.has(i) ? 'source' : ''}"><b>${t.who === 'staff' ? 'Staff' : 'Caller'}</b>${esc(t.text)}</li>`).join('') || `<li class="empty">${S.mode === 'recorded' ? 'Press “Play the call”. Words appear here as the speech model hears them, mistakes included.' : S.mode === 'talk' ? `Try typing: “${S.call.form === 'bank' ? 'Hi, my name is Ann Lee and I lost my debit card' : "Hi, my name is Hana Reid and there's a big pothole on our road"}”.` : 'Waiting for a call.'}</li>`;
  if (low && !S.pin) box.scrollTop = box.scrollHeight;
}
let drawn = '';
function update() {
  const r = (S.now = result());
  $('kind').textContent = filedAs() !== null ? 'Done' : KIND[r.next.kind] + (r.next.why ? `: ${r.next.why[0].toLowerCase()}${r.next.why.slice(1)}` : ''); $('say').textContent = filedAs() !== null ? `Filed as case ${filedAs()}.` : r.next.kind === 'done' ? r.next.say : r.next.kind === 'wait' ? `${r.fields.find((f) => f.id === r.next.id)?.label}: waiting for the answer` : `“${r.next.say}”`;
  $('next').className = r.next.kind; said(); boxes(r); approval(r); lanes(); tick();
}
function tick() { if (S.mode !== 'recorded') return; if ($('head')) $('head').style.left = S.at / length() * 100 + '%'; if ($('clock')) $('clock').textContent = `${clock(S.at)} of ${clock(S.call.length)}`; if ($('play')) $('play').textContent = audio.paused ? (S.at > 0 && S.at < S.call.length - .2 ? 'Carry on' : S.at > 0 ? 'Play again' : 'Play the call') : 'Pause'; }
function all() { modes(); picks(); controls(); drawn = ''; update(); }
audio.onplay = function run() { if (audio.paused) return; S.at = audio.currentTime; const k = turnsNow().length; if (drawn !== k) { drawn = k; update(); } else tick(); requestAnimationFrame(run); };
audio.onpause = tick; audio.onended = () => seek(S.call.length);

// When the page comes from the server, phone calls arrive here as they happen.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  const live = new EventSource('/api/live'), take = (c) => { const old = S.phone.get(c.id); S.phone.set(c.id, c); return !old; };
  live.addEventListener('hello', (e) => { const first = !S.desk; S.desk = true; const d = JSON.parse(e.data); S.phone = new Map(d.calls.map((c) => [c.id, c])); if (first) modes(); if (S.mode === 'phone' && S.phone.has(S.call.id)) { S.call = S.phone.get(S.call.id); update(); } });
  live.onmessage = (e) => { const c = JSON.parse(e.data), fresh = take(c); if (fresh) S.phone = new Map([[c.id, c], ...S.phone]); if (S.mode === 'phone') { if (S.call.id === c.id || (fresh && (!S.call.id || S.call.filed || S.call.over))) { S.call = c; } picks(); update(); } };
  live.onerror = () => { if (!S.desk) live.close(); };
}
showResults($('results'));
$('foot').innerHTML = 'Recordings: Gridspace-Stanford Harper Valley, CC BY 4.0, people playing bank staff and customers. Speech: Moonshine Base and Silero, in the browser or on your own server.';
pickRecorded(CALLS[0]);

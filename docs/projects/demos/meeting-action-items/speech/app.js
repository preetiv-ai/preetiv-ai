import { buildNotes, notesToMarkdown } from './notes.js';

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SAMPLES = {
  warehouse: { file: 'warehouse', date: '2026-08-17', names: ['Grace', 'Mo', 'Tyler'] },
  'ami-es2004b': { file: 'ami-es2004b', date: '2026-02-10', names: [] },
};

let source = null;      // the recording: a Blob, or a sample's URL
let segments = [];      // { start, end, text, voice }
let names = [];         // names[voice], blank until someone types one
let notes = null, title = 'Meeting notes', worker = null, recorder = null, run = 0;

const speaker = (voice) => (voice == null ? undefined : names[voice]?.trim() || `Voice ${voice + 1}`);
const spoken = () => segments.map(({ start, end, text, voice }) => ({ start, end, text, ...(voice != null && { speaker: speaker(voice) }) }));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fail = (text) => { $('error').textContent = text; $('error').hidden = !text; };
const date = () => $('date').value || today();

// ------------------------------------------------------------------ transcript

function drawTranscript() {
  const voices = Math.max(-1, ...segments.map((s) => s.voice ?? -1)) + 1;
  $('voices').replaceChildren(...Array.from({ length: voices }, (_, v) => {
    const input = make('input', { value: names[v] ?? '', placeholder: `Voice ${v + 1}`, id: `voice${v}`, autocomplete: 'off' });
    input.oninput = () => { names[v] = input.value; drawLines(voices); changed(); };
    return make('label', { htmlFor: input.id }, `Voice ${v + 1}`, input);
  }));
  drawLines(voices);
}

function drawLines(voices) {
  $('doc').replaceChildren(...segments.map((s, i) => {
    const play = make('button', { type: 'button', textContent: clock(s.start), title: 'Play from here' });
    play.onclick = () => { $('audio').currentTime = s.start; $('audio').play().catch(() => {}); };
    const who = make('select', { ariaLabel: `Speaker at ${clock(s.start)}` }, make('option', { value: '', textContent: 'Unknown' }),
      ...Array.from({ length: voices + 1 }, (_, v) => make('option', { value: v, textContent: v === voices ? 'New voice' : speaker(v) })));
    who.value = s.voice ?? '';
    who.onchange = () => { s.voice = who.value === '' ? null : Number(who.value); if (s.voice === voices) drawTranscript(); changed(); };
    const text = make('span', { textContent: s.text, contentEditable: 'true', role: 'textbox', ariaLabel: `Words at ${clock(s.start)}` });
    text.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); text.blur(); } };
    text.oninput = () => { const now = text.textContent.trim(); if (now !== s.text) { s.text = now; changed(); } };
    const line = make('div', { className: 'ln' }, play, who, text);
    line.dataset.i = i;
    return line;
  }));
}

$('audio').ontimeupdate = () => {
  const t = $('audio').currentTime, now = $('audio').paused ? -1 : segments.findLastIndex((s) => s.start <= t);
  for (const e of $('doc').children) e.classList.toggle('now', Number(e.dataset.i) === now);
};

function show(from) {
  for (const e of $('doc').children) e.classList.toggle('hit', from.some((x) => x.segment === Number(e.dataset.i)));
  const e = $('doc').children[from[0].segment];
  if (!e) return;
  $('doc').scrollTop += e.getBoundingClientRect().top - $('doc').getBoundingClientRect().top - 60;
  $('audio').currentTime = from[0].start ?? 0;
  if (matchMedia('(max-width:760px)').matches) $('doc').scrollIntoView();
}

// ----------------------------------------------------------------------- notes

function basicNotes() {
  notes = buildNotes(spoken(), { date: date() });
  $('basic').hidden = true;
  $('how').textContent = 'Basic notes, found by rules. Expect some misses and some extras.';
  drawNotes();
}

// Basic notes follow every edit. Claude's cost money, so they wait to be asked.
function changed() {
  if (notes?.method === 'claude') $('how').textContent = 'You changed something since Claude wrote these. Press "Write notes" to update them.';
  else basicNotes();
}

function drawNotes() {
  const times = (x) => x.source.map((s) => { const b = make('button', { type: 'button', className: 'at', textContent: clock(s.start ?? 0), title: s.quote }); b.onclick = () => show([s, ...x.source.filter((o) => o !== s)]); return b; });
  const flags = (x) => x.checks.map((c) => make('p', { className: 'flag', textContent: `Check: ${c}` }));
  const point = (x) => make('li', {}, make('p', { textContent: x.text }), ...flags(x), ...times(x));
  const task = (x) => make('li', {}, make('p', { className: 'task', textContent: x.text }),
    make('p', {}, make('span', { textContent: x.owners.join(' and ') || 'No owner yet', className: x.owners.length ? '' : 'none' }),
      x.due ? `, due ${x.due.date ?? x.due.text}${x.due.date && x.due.text !== x.due.date ? ` ("${x.due.text}")` : ''}` : ', no date'), ...flags(x), ...times(x));
  const block = (heading, rows, draw, empty) => (rows.length || empty ? [make('h3', { textContent: heading }), rows.length ? make('ul', {}, ...rows.map(draw)) : make('p', { className: 'soft', textContent: empty })] : []);
  $('notes').replaceChildren(
    ...(notes.summary ? [make('h3', { textContent: 'Summary' }), make('p', { textContent: notes.summary })] : []),
    ...block('Action items', notes.action_items, task, 'None found.'),
    ...block('Decisions', notes.decisions, point, 'None found.'),
    ...block(notes.method === 'rules' ? 'Questions asked' : 'Open questions', notes.questions, point),
    ...block('Key lines', notes.key_lines, point),
    ...block('Possible action items', notes.maybe, point));
}

$('ask').onclick = async () => {
  const key = $('key').value.trim(), mine = run;
  if (!key) { $('key').focus(); $('asked').textContent = 'Add your API key first.'; return; }
  $('ask').disabled = true; $('asked').textContent = 'Claude is reading the transcript.';
  try {
    const [{ default: Anthropic }, { claudeNotes }] = await Promise.all([import('./vendor/anthropic-sdk.js'), import('./claude.js')]);
    // The key belongs to the person using the page, so using it here is theirs to allow.
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
    const reply = await claudeNotes(client, spoken(), { date: date(), model: $('model').value });
    if (mine !== run) return; // another recording was opened meanwhile
    notes = reply;
    const odd = [...notes.decisions, ...notes.action_items, ...notes.questions].filter((x) => x.checks.length).length;
    $('how').textContent = odd ? `Written by Claude. ${odd} ${odd > 1 ? 'entries are' : 'entry is'} not fully backed by the transcript.` : 'Written by Claude. Every entry points to a line in the transcript.';
    $('basic').hidden = false; $('asked').textContent = '';
    drawNotes();
  } catch (e) {
    $('asked').textContent = { 401: 'That API key was not accepted.', 403: 'That API key may not use this model.', 429: 'Rate limit reached. Try again in a minute.' }[e.status] ?? (e.status === undefined && e.name?.includes('Connection') ? 'Could not reach Claude. Check your connection.' : e.message);
  } finally { $('ask').disabled = false; }
};
$('basic').onclick = basicNotes;

// ----------------------------------------------------------------------- audio

async function samplesOf(input) {
  const data = await (input instanceof Blob ? input : await fetch(input)).arrayBuffer();
  const context = new AudioContext({ sampleRate: 16000 });
  try {
    const sound = await context.decodeAudioData(data);
    const mono = new Float32Array(sound.length);
    for (let c = 0; c < sound.numberOfChannels; c++) sound.getChannelData(c).forEach((x, i) => { mono[i] += x / sound.numberOfChannels; });
    return mono;
  } finally { context.close(); }
}

function busy(on) {
  $('busy').hidden = !on;
  for (const id of ['rec', 'file', 'sample', 'again']) $(id).disabled = on;
}

const STEPS = { listen: 'Transcribing', voices: 'Telling voices apart' };
function progress({ step, file, part }) {
  $('step').textContent = step === 'download' ? (part >= 1 || !file ? 'Loading the speech model. The first time takes longest.' : `Downloading the speech model (${file.split('/').pop()})`) : `${STEPS[step]}, ${Math.round(part * 100)}%`;
  $('part').value = part;
}

async function transcribe() {
  fail(''); busy(true); progress({ step: 'download', part: 0 });
  try {
    const audio = await samplesOf(source).catch(() => { throw new Error('This file has no sound the browser can read. Try MP3, M4A or WAV.'); });
    if (audio.length < 8000) throw new Error('That recording is too short.');
    const found = await new Promise((resolve, reject) => {
      worker = new Worker('worker.js', { type: 'module' });
      worker.onerror = () => reject(new Error('The speech model could not start. Check your connection and try again.'));
      worker.onmessage = ({ data }) => {
        if (data.ready) worker.postMessage({ audio, options: { size: $('size').value, people: Number($('people').value) || null } }, [audio.buffer]);
        else if (data.progress) progress(data.progress);
        else if (data.error) reject(new Error(`Transcription failed: ${data.error}`));
        else resolve(data.segments);
      };
      $('stop').onclick = () => reject(null);
    });
    if (!found.length) throw new Error('No speech was found in that recording.');
    open(found, []);
  } catch (e) { if (e) fail(e.message); } finally { worker?.terminate(); worker = null; busy(false); }
}

function open(found, who) {
  run++; segments = found; names = [...who];
  drawTranscript(); basicNotes(); $('doc').scrollTop = 0;
}

function use(input, name) {
  if ($('audio').src.startsWith('blob:')) URL.revokeObjectURL($('audio').src);
  source = input; title = name;
  $('audio').src = input instanceof Blob ? URL.createObjectURL(input) : input;
}

async function sample() {
  const s = SAMPLES[$('sample').value];
  use(`samples/${s.file}.mp3`, $('sample').selectedOptions[0].textContent.replace(/ \(.*/, ''));
  $('date').value = s.date; fail('');
  open(await (await fetch(`samples/${s.file}.json`)).json(), s.names);
}
$('sample').onchange = sample;
$('again').onclick = transcribe;
$('date').onchange = changed;
$('file').onchange = () => { const f = $('file').files[0]; if (!f) return; use(f, f.name.replace(/\.\w+$/, '')); $('date').value = today(); $('file').value = ''; transcribe(); };

$('rec').onclick = async () => {
  if (recorder) { recorder.stop(); return; }
  fail('');
  let mic;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { fail('The browser has no access to a microphone. Allow it, or open a recording.'); return; }
  const parts = [], began = Date.now();
  recorder = new MediaRecorder(mic);
  const tick = setInterval(() => { $('rec').textContent = `Stop, ${clock((Date.now() - began) / 1000)}`; }, 500);
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.onstop = () => {
    clearInterval(tick); mic.getTracks().forEach((t) => t.stop());
    const type = recorder.mimeType; recorder = null;
    $('rec').textContent = 'Record'; $('rec').className = 'go';
    use(new Blob(parts, { type }), 'Recording'); $('date').value = today(); transcribe();
  };
  recorder.start(); $('rec').textContent = 'Stop, 0:00'; $('rec').className = 'rec';
};

// ---------------------------------------------------------------------- export

const say = (text) => { $('msg').textContent = text; };
const save = (name, text, type) => { const a = make('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); say(`Saved ${name}.`); };
const slug = () => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'meeting';
$('md').onclick = () => navigator.clipboard.writeText(notesToMarkdown(notes, title)).then(() => say('Copied.'), () => say('The browser blocked copying.'));
$('json').onclick = () => save(`${slug()}-notes.json`, JSON.stringify({ title, ...notes, transcript: spoken() }, null, 2), 'application/json');
$('txt').onclick = () => save(`${slug()}.txt`, spoken().map((s) => `[${clock(s.start)}] ${s.speaker ? `${s.speaker}: ` : ''}${s.text}`).join('\n') + '\n', 'text/plain');

const bars = (id, rows) => $(id).append(...rows.map(([label, v]) => { const i = make('i'); i.style.setProperty('--w', `${v}%`); return make('div', { className: 'r' }, make('span', { textContent: label }), make('b', { textContent: `${v}%` }), i); }));
bars('b1', [['Exact words, speakers known', 95], ['Whisper, voices grouped and named', 80], ['Exact words, speakers unknown', 11], ['Whisper, speakers unknown', 11]]);
bars('b2', [['Tiny', 21], ['Base', 15], ['Small', 19]]);
sample().catch(() => fail('The sample could not load. Open this page from a web server, not as a file.'));

const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const $ = (id) => document.getElementById(id);
const say = (text) => { $('status').textContent = text; };
const pct = (x) => `${Math.round(100 * x)}%`;

function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
}

// ---------- model ----------
let model = null;
function loadModel() {
  model ||= import(LIB).then((lib) => TriageModel.load(lib, {
    onProgress: (p) => { if (p.status === 'progress' && /onnx$/.test(p.file) && p.total) say(`Downloading the model: ${pct(p.loaded / p.total)}`); },
  }));
  model.catch(() => { model = null; }); // let the next click try again
  return model;
}

// ---------- teams ----------
function drawTeams() {
  $('fields').replaceChildren(...Triage.QUEUES.map((q) => {
    const label = el('label', '', q.name), box = el('textarea');
    label.htmlFor = box.id = `team-${q.id}`;
    box.value = q.says.join('\n');
    return el('div', '', label, box);
  }));
}
// A team with no description left is skipped.
const teams = () => Triage.QUEUES.map((q) => ({ ...q, says: $(`team-${q.id}`).value.split('\n').map((s) => s.trim()).filter(Boolean) })).filter((q) => q.says.length);

// ---------- triage ----------
let results = []; // newest first: { raw, queues, out }
const settings = () => ({ ...Triage.SETTINGS, threshold: $('threshold').value / 100 });

async function triageAll(emails) {
  const queues = teams();
  if (queues.length < 2) return say('Give at least two teams a description.');
  const buttons = [$('go'), $('samples')];
  buttons.forEach((b) => { b.disabled = true; });
  try {
    say('Loading the model');
    const entail = await loadModel();
    for (const [i, raw] of emails.entries()) {
      say(emails.length > 1 ? `Reading email ${i + 1} of ${emails.length}` : 'Reading the email');
      await new Promise((r) => setTimeout(r)); // let the page repaint
      results.unshift({ raw, queues, out: await Triage.triage(raw, entail, { queues, settings: settings() }) });
      render();
    }
    say('');
  } catch (err) {
    console.error(err);
    say('The model could not be loaded or run. Check your connection and try again.');
  }
  buttons.forEach((b) => { b.disabled = false; });
}

// ---------- results ----------
const ORDER = { urgent: 0, high: 1, normal: 2 };
const LABEL = { urgent: 'Urgent. ', high: 'High priority. ', normal: '' };

function item(r) {
  const o = r.out;
  const row = el('details', '', el('summary', '',
    el('b', '', r.raw.subject || o.mail.body.slice(0, 60) || '(empty)'), el('span', `to ${o.action}`, o.to),
    el('span', 'why small soft', LABEL[o.priority] + o.reason + (o.priority === 'high' ? ` Mentions "${o.hurry}".` : ''))));
  row.open = Boolean(r.open);
  row.addEventListener('toggle', () => { r.open = row.open; });
  const bars = o.ranked.map((q) => {
    const fill = el('i'); fill.style.width = pct(q.confidence);
    return el('div', 'bar', el('span', '', q.name), el('span', 'track', fill), el('span', '', pct(q.confidence)));
  });
  row.append(el('div', 'more', el('blockquote', 'small', r.raw.body), ...bars));
  if (o.mail.cut) row.lastChild.append(el('p', 'small soft', 'Only the first 250 words were read.'));
  return el('li', '', row);
}

function render() {
  $('shown').textContent = `${$('threshold').value}% sure`;
  $('results').hidden = !results.length;
  // Routing is redone from the stored scores, so moving the slider doesn't run the model again.
  for (const r of results) Object.assign(r.out, Triage.route(r.out.mail, r.out.scores, r.out.riskScores, { queues: r.queues, settings: settings() }));
  const n = { auto: 0, review: 0, escalate: 0 };
  results.forEach((r) => { n[r.out.action]++; });
  $('counts').textContent = `${n.auto} sent to a team, ${n.review} for a person to check, ${n.escalate} escalated. Open an email to see the scores.`;
  $('list').replaceChildren(...[...results].sort((a, b) => ORDER[a.out.priority] - ORDER[b.out.priority]).map(item));
}

// ---------- start ----------
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const raw = { subject: $('subject').value.trim(), body: $('body').value };
  if (!raw.subject && !raw.body.trim()) return say('Add an email first.');
  triageAll([raw]);
});
$('samples').addEventListener('click', () => triageAll(SAMPLES));
$('threshold').addEventListener('input', render);
$('clear').addEventListener('click', () => { results = []; render(); $('subject').focus(); });
$('reset').addEventListener('click', drawTeams);
$('threshold').value = Math.round(100 * Triage.SETTINGS.threshold);
$('subject').value = SAMPLES[0].subject; $('body').value = SAMPLES[0].body;
drawTeams();
render();

import { parseDiff } from './src/diff.js';
import { reviewDiff } from './src/review.js';
import { claudeModel } from './src/claude.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};

// Everything from a diff or a model is set as text, never as HTML.
function noteCard(c, dropped) {
  const where = c.side === 'LEFT' ? 'removed line' : `line ${c.line}`;
  const by = c.source === 'rules' ? 'fixed check' : 'AI';
  const card = el('div', { className: `note ${c.severity}${dropped ? ' out' : ''}` },
    el('small', { textContent: dropped ? `Dropped by the second check, ${where}` : `${c.severity}, ${c.category}, ${where}, found by ${by}` }),
    el('b', { textContent: c.title }),
    el('p', { textContent: c.explanation }));
  if (dropped) card.append(el('p', { textContent: `Why it was dropped: ${c.reason}` }));
  if (c.suggestion) card.append(el('pre', { textContent: c.suggestion }));
  return card;
}

function draw(diff, { comments = [], dropped = [], summary = '', skipped = [] } = {}) {
  const files = parseDiff(diff);
  const at = (list, path, l) => list.filter((c) => c.path === path && c.line === (c.side === 'LEFT' ? l.old : l.new));
  $('view').replaceChildren(...files.map((f) => {
    const box = el('div', { className: 'file' }, el('h3', { textContent: f.path }));
    for (const h of f.hunks) {
      if (h.section) box.append(el('div', { className: 'gap', textContent: h.section }));
      for (const l of h.lines) {
        box.append(el('div', { className: `row ${l.type}` }, el('span', { textContent: l.old ?? '' }), el('span', { textContent: l.new ?? '' }), el('pre', { textContent: l.text || ' ' })));
        for (const c of at(comments, f.path, l)) box.append(noteCard(c, false));
        for (const c of at(dropped, f.path, l)) box.append(noteCard(c, true));
      }
    }
    return box;
  }));
  const notes = [];
  if (summary) notes.push(el('p', { textContent: summary }));
  if (skipped.length) notes.push(el('p', { textContent: `Not reviewed: ${skipped.map((s) => `${s.path} (${s.reason})`).join(', ')}` }));
  $('summary').replaceChildren(...notes);
}

function status(text, bad = false) {
  $('status').textContent = text;
  $('status').className = bad ? 'bad' : '';
}
const counted = (n) => (n === 1 ? '1 comment' : `${n} comments`);

// Inside claude.ai the page asks Claude as the viewer. The tools have the same shape as the agent's own.
function hostedModel(sample, signal) {
  return {
    run: async ({ system, prompt, tools }) =>
      (await sample(`${system}\n\n${prompt}`, { tools, signal, modelTier: 'complex' })).text,
    json: ({ system, prompt, schema }) =>
      sample.json(`${system}\n\n${prompt}\n\nAnswer with only JSON that matches this schema:\n${JSON.stringify(schema)}`, { signal, modelTier: 'complex' }),
  };
}

async function keyModel(key, signal) {
  const { default: Anthropic } = await import('./vendor/anthropic.js');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  const create = client.beta.messages.create.bind(client.beta.messages);
  return claudeModel({ beta: { messages: { create: (body) => create(body, { signal }) } } });
}

const data = await (await fetch('examples.json')).json();
let hosted = null;
let running = null;

function showSample() {
  const s = data.samples[$('sample').selectedIndex];
  $('diff').value = s.diff;
  draw(s.diff, s.review);
  status(s.note);
}

async function showRules() {
  const diff = $('diff').value;
  if (!diff.trim()) { draw(''); status('Paste a diff to begin.'); return; }
  const review = await reviewDiff(diff);
  draw(diff, review);
  if (!review.filesReviewed.length && !review.skipped.length) status('This does not look like a diff. Run "git diff" and paste what it prints.', true);
  else status(`Fixed checks: ${counted(review.comments.length)}. Claude has not looked at it yet.`);
}

async function review() {
  const diff = $('diff').value;
  if (!parseDiff(diff).length) { status('Paste a diff first.', true); return; }
  running = new AbortController();
  const { signal } = running;
  $('review').disabled = true;
  $('stop').hidden = false;
  try {
    let model;
    if (window.claude?.use) {
      hosted ??= await window.claude.use('sample');
      if (!hosted) { status('Claude is not available in this view. The samples and fixed checks still work.', true); return; }
    }
    if (hosted) model = hostedModel(hosted, signal);
    else {
      const key = $('key').value.trim();
      if (!key) {
        $('keybox').hidden = false;
        $('key').focus();
        status('Add a Claude API key to review with Claude. The samples and fixed checks work without one.');
        return;
      }
      model = await keyModel(key, signal);
    }
    draw(diff);
    status('Claude is reading the change.');
    let found = 0;
    const result = await reviewDiff(diff, { model, onStep(s) {
      if (signal.aborted) return;
      if (s.type === 'comment') status(`Claude is reading the change. Possible problems so far: ${++found}.`);
      if (s.type === 'verify') status(`Checking ${counted(s.count)} against the code.`);
    } });
    if (signal.aborted) return;
    draw(diff, result);
    const gone = result.dropped.length ? ` ${counted(result.dropped.length)} dropped by the second check.` : '';
    status(`${result.comments.length ? `Claude's review: ${counted(result.comments.length)}.` : 'Claude found no problems.'}${gone}`);
  } catch (err) {
    if (signal.aborted) status('Stopped.');
    else if (err?.code === 'rate_limited' || err?.status === 429) status('Claude is busy or you have reached a limit. Try again in a few minutes.', true);
    else if (err?.status === 401) status('That API key was not accepted.', true);
    else if (err?.code === 'not_granted') status('This page was not allowed to use Claude.', true);
    else status(`The review failed: ${err?.message ?? err}`, true);
  } finally {
    running = null;
    $('review').disabled = false;
    $('stop').hidden = true;
  }
}

{
  $('sample').append(...data.samples.map((s) => el('option', { textContent: s.name })));
  $('sample').addEventListener('change', () => { running?.abort(); showSample(); });
  $('edit').addEventListener('click', () => {
    const open = $('paste').hidden;
    $('paste').hidden = !open;
    $('edit').setAttribute('aria-expanded', open);
    if (open) { $('diff').focus(); $('diff').select(); }
  });
  $('diff').addEventListener('input', () => { running?.abort(); $('paste').hidden = false; $('edit').setAttribute('aria-expanded', true); showRules(); });
  $('review').addEventListener('click', review);
  $('stop').addEventListener('click', () => { running?.abort(); status('Stopped.'); });

  const b = data.benchmark;
  $('finding').textContent = b.finding;
  $('caveat').textContent = b.caveat;
  $('bars').replaceChildren(...b.rows.map((r) => {
    const bar = el('i');
    bar.style.width = `${(r.value / r.of) * 75}%`;
    return el('div', { className: `bar${r.bad ? ' bad' : ''}` }, el('span', { textContent: r.label }), el('div', {}, bar, el('strong', { textContent: `${r.value} of ${r.of}` })));
  }));
  showSample();
  window.claude?.use?.('sample').then((s) => { hosted = s; });
}

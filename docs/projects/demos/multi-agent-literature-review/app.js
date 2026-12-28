import { claudeModel, metered } from './src/models.js';
import { localLibrary, onlineLibrary } from './src/library.js';
import { teamReview } from './src/team.js';
import { toMarkdown } from './src/markdown.js';
import { agentName, messageText } from './src/describe.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const status = (text, bad = false) => {
  $('status').textContent = text;
  $('status').className = bad ? 'bad' : '';
};

let shown = null;
let running = null;
let hosted = null;

// Papers and model answers are set as text, never as HTML.
function logLine(m) {
  return el('li', { className: m.from }, el('b', { textContent: `${agentName(m.from)} to ${agentName(m.to)}` }), messageText(m));
}

function drawReview() {
  const box = $('review');
  $('copy').hidden = !shown?.sections.length;
  if (!shown) { box.replaceChildren(); return; }
  const { papers, draft, sections, log } = shown;
  const marks = $('marks').checked;
  const byId = new Map(papers.map((p) => [p.id, p]));
  const order = [...new Set(sections.flatMap((s) => s.sentences.flatMap((x) => x.papers)))];
  const cites = (ids) => el('sup', {}, ...ids.map((id) => el('a', { href: `#ref-${order.indexOf(id) + 1}`, textContent: `[${order.indexOf(id) + 1}]` })));
  const events = log.filter((m) => m.where === 'review');
  const why = (s) => events.find((m) => m.type === 'reject' && m.sentence === s)?.problem;
  const kids = [];
  for (const d of marks ? draft : sections) {
    kids.push(el('h3', { textContent: d.heading }));
    const p = el('p');
    for (const x of d.sentences) {
      const fix = marks && events.find((m) => ['fixed', 'replaced'].includes(m.type) && m.before === x.text);
      const gone = marks && events.some((m) => m.type === 'dropped' && m.sentence === x.text);
      if (fix) p.append(el('del', { textContent: x.text }), ' ', el('ins', { textContent: fix.sentence }), cites(fix.papers ?? x.papers));
      else if (gone) p.append(el('del', { textContent: x.text }));
      else p.append(x.text, cites(x.papers));
      if (fix || gone) p.append(el('small', { textContent: why(x.text) || 'Not supported by the paper.' }));
      else p.append(' ');
    }
    kids.push(p);
  }
  if (order.length) {
    kids.push(el('h3', { textContent: 'References' }), el('ol', { className: 'refs' }, ...order.map((id, i) => {
      const p = byId.get(id);
      const title = p.url?.startsWith('https://') ? el('a', { href: p.url, target: '_blank', rel: 'noopener', textContent: p.title }) : p.title;
      const who = p.authors?.length ? `, ${p.authors[0]}${p.authors.length > 1 ? ' et al.' : ''}` : '';
      return el('li', { id: `ref-${i + 1}` }, title, `${who}${p.year ? `, ${p.year}` : ''}`);
    })));
  } else kids.push(el('p', { textContent: papers.length ? 'No sentence passed the critic, so there is no review.' : 'No papers were found that answer this question. Try other words.' }));
  box.replaceChildren(...kids);
}

function show(result) {
  shown = result;
  $('log').replaceChildren(...result.log.map(logLine));
  $('log').scrollTop = 0;
  drawReview();
}

// Inside claude.ai the page asks Claude as the viewer.
const hostedModel = (sample, signal) => ({
  name: 'Claude',
  json: ({ system, prompt, schema }) => sample.json(`${system}\n\n${prompt}\n\nAnswer with only JSON that matches this schema:\n${JSON.stringify(schema)}`, { signal, cache: false }),
});

async function keyModel(key, signal) {
  const { default: Anthropic } = await import('./vendor/anthropic.js');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  const create = client.beta.messages.create.bind(client.beta.messages);
  return claudeModel({ beta: { messages: { create: (body) => create(body, { signal }) } } });
}

let saved;
async function pickLibrary() {
  if ($('library').value === 'online') return onlineLibrary();
  saved ??= fetch('library.json').then((r) => r.json()).then(localLibrary);
  return saved;
}

async function run(event) {
  event.preventDefault();
  const question = $('question').value.trim();
  if (!question) { status('Type a question first.', true); $('question').focus(); return; }
  running?.abort();
  const mine = running = new AbortController();
  const { signal } = mine;
  $('go').disabled = true;
  $('stop').hidden = false;
  try {
    let model;
    if (window.claude?.use) {
      hosted ??= await window.claude.use('sample');
      if (!hosted) { status('Claude is not available in this view. The saved reviews still work.', true); return; }
      model = hostedModel(hosted, signal);
    } else {
      const key = $('key').value.trim();
      if (!key) {
        $('keybox').hidden = false;
        $('key').focus();
        status('Add a Claude API key to run the agents. The saved reviews work without one.');
        return;
      }
      model = await keyModel(key, signal);
    }
    const library = await pickLibrary();
    if (signal.aborted) return;
    shown = null;
    drawReview();
    $('log').replaceChildren();
    status('The search agent is planning.');
    const meter = metered(model, { max: 4, signal });
    const next = { plan: 'Searching and picking papers.', papers: 'Reading the papers and checking the notes.', gaps: 'The critic asked for another search.', covered: 'Writing the review.', draft: 'The critic is checking the draft.' };
    const result = await teamReview(meter, library, question, {
      count: 6,
      candidates: 16,
      onMessage(m) {
        if (signal.aborted) return;
        $('log').append(logLine(m));
        $('log').scrollTop = $('log').scrollHeight;
        if (next[m.type]) status(next[m.type]);
      },
    });
    if (signal.aborted) return;
    show(result);
    status(`Written by Claude in ${meter.calls} calls. Searched ${library.name}.`);
  } catch (err) {
    if (signal.aborted) return;
    if (err?.code === 'rate_limited' || err?.status === 429) status('Claude is busy or you have reached a limit. Try again in a few minutes.', true);
    else if (err?.status === 401) status('That API key was not accepted.', true);
    else if (err?.code === 'not_granted') status('This page was not allowed to use Claude.', true);
    else status(`The review failed: ${err?.message ?? err}`, true);
    mine.abort(); // stops the other agents' waiting calls
  } finally {
    if (running === mine) {
      running = null;
      $('go').disabled = false;
      $('stop').hidden = true;
    }
  }
}

function stop() {
  running?.abort();
  running = null;
  $('go').disabled = false;
  $('stop').hidden = true;
}

const data = await (await fetch('examples.json')).json();
function openSample() {
  stop();
  const s = data.reviews[$('sample').selectedIndex];
  $('question').value = s.question;
  show(s);
  status(data.note);
}

{
  const online = !window.claude?.use; // claude.ai pages can't call other sites
  $('library').append(...(online ? [el('option', { value: 'online', textContent: 'Hugging Face Papers (online)' })] : []), el('option', { value: 'saved', textContent: `${data.papers.toLocaleString('en')} saved AI papers` }));
  $('sample').append(...data.reviews.map((s) => el('option', { textContent: s.question })));
  $('sample').addEventListener('change', openSample);
  $('marks').addEventListener('change', drawReview);
  $('ask').addEventListener('submit', run);
  $('stop').addEventListener('click', () => { stop(); status('Stopped.'); });
  $('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(toMarkdown(shown));
      $('copy').textContent = 'Copied';
    } catch {
      $('copy').textContent = 'Copying was blocked';
    }
    setTimeout(() => { $('copy').textContent = 'Copy as Markdown'; }, 2000);
  });

  $('finding').textContent = data.finding;
  $('bars').replaceChildren(...data.bars.map((b) => {
    const bar = el('i');
    bar.style.width = `${b.percent * 0.72}%`;
    return el('div', { className: 'bar' }, el('span', { textContent: b.label }), el('div', {}, bar, el('strong', { textContent: b.text })));
  }));
  $('notes').replaceChildren(...data.notes.map((n) => el('p', { textContent: n })));
  openSample();
}

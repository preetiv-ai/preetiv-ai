import { SPECIALISTS } from './src/agents.js';
import { claudeModel } from './src/claude.js';
import { handle } from './src/router.js';
import { SPECIALIST_TOOLS } from './src/tools.js';
import { customerIds, newWorld } from './src/world.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const words = (name) => name.replaceAll('_', ' ');
const nameOf = (id) => SPECIALISTS[id]?.name || { person: 'Support team', router: 'Router' }[id];

const { examples, results } = await (await fetch('examples.json')).json();
let world, thread = [], events = [], playing = 0, running = null, hosted = null;

// The board
for (const [id, s] of Object.entries(SPECIALISTS)) {
  const panel = el('div', { className: 'panel', id: `node-${id}` }, el('i', { className: 'jack' }), el('h3', { textContent: s.name }),
    el('ul', {}, ...SPECIALIST_TOOLS[id].map((t) => el('li', { id: `tool-${t}`, textContent: words(t) }))));
  panel.style.setProperty('--c', `var(--${id})`);
  $('panels').append(panel);
}

function jackAt(id) {
  const box = $('board').getBoundingClientRect(), j = $(`node-${id}`).querySelector('.jack').getBoundingClientRect();
  return [j.x + j.width / 2 - box.x, j.y + j.height / 2 - box.y];
}

function drawCords() {
  const cords = [];
  for (const e of events) {
    if (e.type === 'route') for (const t of e.tasks) cords.push(['router', t.agent, t.agent]);
    if (e.type === 'handoff') cords.push([e.from, e.to, e.to]);
  }
  const seen = new Set();
  const want = cords.filter(([a, b]) => !seen.has(a + b) && seen.add(a + b)).map(([a, b, color]) => {
    const [x1, y1] = jackAt(a), [x2, y2] = jackAt(b);
    const d = a === 'router' ? `M${x1} ${y1}C${x1} ${y1 + 70} ${x2} ${y2 - 70} ${x2} ${y2}` : `M${x1} ${y1}C${x1} ${y1 - 62} ${x2} ${y2 - 62} ${x2} ${y2}`;
    return { key: a + b, d, color };
  });
  const old = new Map([...$('cords').children].map((p) => [p.dataset.key, p]));
  for (const [key, p] of old) if (!want.some((w) => w.key === key)) p.remove();
  for (const w of want) {
    let p = old.get(w.key);
    if (!p) { p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.dataset.key = w.key; p.setAttribute('pathLength', 1); p.style.stroke = `var(--${w.color})`; $('cords').append(p); }
    p.setAttribute('d', w.d);
  }
}

const input = (o) => Object.entries(o || {}).map(([k, v]) => (typeof v === 'boolean' ? (v ? k : `not ${k}`) : String(v))).join(', ');
function stepRow(e) {
  const row = (who, what, note) => el('li', {}, el('b', { textContent: who }), el('span', {}, what, ...(note ? [el('small', { textContent: note })] : [])));
  if (e.type === 'route' && e.risk) return row('Risk check', `"${e.risk.word}" goes straight to escalation.`);
  if (e.type === 'route') return row('Router', e.tasks.length ? e.tasks.map((t) => `${nameOf(t.agent)}: ${t.request}`).join('\n') : 'Nothing to act on yet, so it asked what is needed.');
  if (e.type === 'tool') return row(nameOf(e.agent), `${words(e.name)}${input(e.input) ? ` (${input(e.input)})` : ''}`, e.output);
  if (e.type === 'handoff') return row(nameOf(e.from), `Handed over to ${nameOf(e.to)}`, e.note);
  if (e.type === 'fallback') return row('Program', e.why);
  return null;
}

function render(effects) {
  $('thread').replaceChildren(...thread.map((m) => el('li', { className: m.from === 'customer' ? 'customer' : 'agent' }, el('b', { textContent: m.from === 'customer' ? world.customer.name : nameOf(m.from) }), m.text)));
  const route = events.find((e) => e.type === 'route');
  $('router-note').textContent = !route ? (running ? 'Reading the message' : 'Waiting for a message') : route.risk ? 'Skipped: a risk word was found' : route.tasks.length > 1 ? `Split into ${route.tasks.length} tasks` : route.tasks.length ? 'One task' : 'No request yet';
  for (const id of Object.keys(SPECIALISTS)) {
    $(`node-${id}`).classList.toggle('on', events.some((e) => (e.type === 'route' && e.tasks.some((t) => t.agent === id)) || (e.type === 'handoff' && e.to === id)));
    for (const t of SPECIALIST_TOOLS[id]) {
      const calls = events.filter((e) => e.type === 'tool' && e.name === t);
      $(`tool-${t}`).className = calls.some((c) => !c.refused) ? 'used' : calls.length ? 'refused' : '';
    }
  }
  $('steps').replaceChildren(...events.map(stepRow).filter(Boolean));
  if (!events.length) $('steps').append(el('li', { textContent: 'Nothing yet.' }));
  $('effects').replaceChildren(...effects.map((e) => el('li', {}, e.text, ...(e.detail ? [el('small', { textContent: e.detail })] : []))));
  if (!effects.length) $('effects').append(el('li', { textContent: 'Nothing was changed.' }));
  drawCords();
}

function describe() {
  const c = world.customer;
  $('about').textContent = `${c.name} in ${c.town}. ${c.plan}.`;
}

function stop() { playing++; running?.abort(); running = null; $('send').disabled = false; $('status').textContent = ''; }

async function showExample(animate) {
  stop();
  const x = examples[+$('example').value], mine = playing;
  world = newWorld(x.customer); $('customer').value = x.customer; describe();
  thread = [{ from: 'customer', text: x.message }]; events = [];
  const quick = !animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const e of x.events) {
    events.push(e);
    if (e.type === 'reply') thread.push({ from: e.agent, text: e.text });
    if (!quick) { render([]); await new Promise((r) => setTimeout(r, 650)); if (mine !== playing) return; }
  }
  if (!x.events.some((e) => e.type === 'reply')) thread.push({ from: 'router', text: x.reply });
  render(x.effects);
  $('message-label').textContent = 'Write your own message';
  $('status').textContent = `Saved run by ${results.model}, a small local model.`;
}

function startOver() {
  stop();
  world = newWorld($('customer').value); thread = []; events = [];
  describe(); render([]);
  $('example').value = '';
  $('message-label').textContent = `Write as ${world.customer.name}`;
}

// Inside claude.ai the page asks Claude as the viewer. Elsewhere it needs a key.
function hostedModel(sample, signal) {
  return {
    run: async ({ system, prompt, tools }) => {
      const own = tools.map(({ name, description, inputSchema, execute }) => ({ name, description, inputSchema, execute }));
      return (await sample(`${system}\n\n${prompt}`, { tools: own, signal, cache: false })).text;
    },
    json: ({ system, prompt, schema }) => sample.json(`${system}\n\n${prompt}\n\nAnswer with only JSON that matches this schema:\n${JSON.stringify(schema)}`, { signal, cache: false }),
  };
}

async function getModel(signal) {
  if (window.claude?.use) {
    hosted ??= await window.claude.use('sample');
    if (hosted) return hostedModel(hosted, signal);
    throw new Error('Claude is not available in this view. The saved examples still work.');
  }
  const key = $('key').value.trim();
  if (!key) { $('keybox').open = true; $('key').focus(); throw new Error('Add a Claude API key to run your own message. The saved examples work without one.'); }
  const { default: Anthropic } = await import('./vendor/anthropic.js');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  const create = client.beta.messages.create.bind(client.beta.messages);
  return claudeModel({ beta: { messages: { create: (body) => create(body, { signal }) } } });
}

async function send(ev) {
  ev.preventDefault();
  const message = $('message').value.trim();
  if (!message || running) return;
  const fresh = $('example').value !== '' || world.id !== $('customer').value;
  const control = new AbortController();
  $('send').disabled = true; $('status').textContent = 'Connecting to Claude.';
  playing++; running = control;
  try {
    const model = await getModel(control.signal);
    if (control.signal.aborted) return;
    if (fresh) { world = newWorld($('customer').value); thread = []; $('example').value = ''; describe(); }
    const history = thread.map((m) => ({ from: m.from === 'customer' ? 'Customer' : nameOf(m.from), text: m.text }));
    thread.push({ from: 'customer', text: message }); events = []; $('message').value = '';
    $('status').textContent = 'Working.'; render(world.effects);
    const out = await handle(model, world, message, { history, emit: (e) => { if (running === control) { events.push(e); render(world.effects); } } });
    if (running !== control) return;
    thread.push(...out.replies.map((r) => ({ from: r.agent, text: r.text })));
    render(world.effects);
    $('message-label').textContent = `Write back as ${world.customer.name}`;
    $('status').textContent = 'Answered by Claude.';
  } catch (err) {
    if (running === control) $('status').textContent = err.message;
  } finally {
    if (running === control) { running = null; $('send').disabled = false; }
  }
}

// Test results
const pct = (r) => Math.round((100 * r.passed) / r.total);
$('finding').textContent = results.finding;
$('bars').append(...[['Router and specialists', results.team, ''], ['One agent, every tool', results.solo, 'other']].map(([label, r, cls]) => {
  const fill = el('i'); fill.style.width = `${pct(r)}%`;
  return el('div', { className: `bar ${cls}` }, el('span', { textContent: label }), el('div', {}, fill), el('strong', { textContent: `${r.passed}/${r.total}` }));
}));
$('method').textContent = results.method;

$('example').append(el('option', { value: '', textContent: 'None, write my own' }), ...examples.map((x, i) => el('option', { value: i, textContent: x.title })));
$('example').value = '0';
$('customer').append(...customerIds.map((id) => el('option', { value: id, textContent: newWorld(id).customer.name })));
$('example').addEventListener('change', () => ($('example').value === '' ? startOver() : showExample(true)));
$('customer').addEventListener('change', startOver);
$('reset').addEventListener('click', startOver);
$('form').addEventListener('submit', send);
$('keybox').hidden = !!window.claude?.use;
new ResizeObserver(drawCords).observe($('board'));
showExample(false);

// Keeps a half-written message when the page updates.
const hot = window.claude?.hot;
hot?.snapshot(() => ({ message: $('message').value }));
hot?.ready?.((d) => { if (d?.message && !$('message').value) $('message').value = d.message; });

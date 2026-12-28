// One page, two uses: on the server it follows /api/state; as a preview it plays back recordings from data.js.
{
const $ = id => document.getElementById(id), SHOWN = 130, ALARM = 4, SHIFTED = 0.2;
const NAMES = {rates: 'Interest rates rise', layoffs: 'Layoffs spread', advert: 'An advert brings new customers'};
const MARKET = {...NAMES, normal: 'Normal'};
let weeks = [], events = [], at = null, live = !window.RECORDINGS;

const say = e => ({
  first_model: () => `Model 0 trained on ${e.rows.toLocaleString()} past loans and put into use.`,
  market: () => e.market === 'normal' ? 'The market goes back to normal.' : `${NAMES[e.market]}${e.by === 'timetable' ? ' (from the timetable)' : ''}.`,
  alarm: () => 'Alarm: finished loans no longer fit the model. Retraining starts.',
  refused: () => `Tried a replacement, but it was not clearly better on unseen loans (${e.wins_by} standard errors, 2 needed). Kept the old one.`,
  promoted: () => `Model ${e.version} put into use: ${e.wins_by} standard errors better on unseen loans, ${e.earlier === undefined ? `trained on ${e.weeks} weeks` : `the same as model ${e.earlier}, brought back`}${e.reason === 'refresh' ? ' (routine refresh)' : ''}.`,
}[e.kind] || (() => e.kind))();

const make = (tag, attrs, text) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text != null) n.textContent = text;
  return n;
};

function chart(id, rows, first, {lines, limit, least, digits}) {
  const svg = $(id), W = svg.clientWidth, H = svg.clientHeight, L = 34, R = 12, T = 22, B = 24;
  svg.replaceChildren();
  if (!W || !rows.length) return;
  const x = w => L + (w - first) / (SHOWN - 1) * (W - L - R);
  const top = Math.max(least, ...rows.flatMap(r => lines.map(l => l.of(r) ?? 0))) * 1.08;
  const y = v => H - B - v / top * (H - T - B), add = (...a) => svg.append(make(...a));
  let start = null;   // shade the weeks in which the market was changed
  rows.forEach((r, i) => {
    if (r.market !== 'normal' && start === null) start = r.week;
    if (start !== null && (r.market === 'normal' || i === rows.length - 1)) {
      add('rect', {x: x(start), y: T, width: Math.max(1, x(r.week) - x(start)), height: H - T - B, fill: 'var(--band)'});
      start = null;
    }
  });
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find(s => top / s <= 5.5) || 50;
  for (let v = 0; v <= top; v += step) {
    add('line', {x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--line)'});
    add('text', {x: L - 6, y: y(v) + 4, 'text-anchor': 'end'}, v.toFixed(digits));
  }
  for (let w = Math.ceil(first / 20) * 20; w < first + SHOWN; w += W < 500 ? 40 : 20)
    add('text', {x: x(w), y: H - 6, 'text-anchor': 'middle'}, w.toLocaleString());
  if (limit) {
    add('line', {x1: L, x2: W - R, y1: y(limit.v), y2: y(limit.v), stroke: 'var(--ink)', 'stroke-dasharray': '5 4'});
    add('text', {x: W - R, y: y(limit.v) - 6, 'text-anchor': 'end', class: 'name'}, limit.name);
  }
  for (const l of lines) {
    let d = '', pen = 'M';
    for (const r of rows) { const v = l.of(r); if (v == null) { pen = 'M'; continue; } d += `${pen}${x(r.week).toFixed(1)} ${y(v).toFixed(1)}`; pen = 'L'; }
    add('path', {d, fill: 'none', stroke: `var(--${l.color})`, 'stroke-width': 2, 'stroke-linejoin': 'round'});
  }
  if (id === 'miss') for (const e of events) if (e.kind === 'promoted' && e.week >= first && e.week <= rows.at(-1).week)
    add('path', {d: `M${x(e.week) - 6} ${T - 12}h12l-6 9z`, fill: 'var(--loop)'});
  if (at !== null && at >= first && at <= rows.at(-1).week) {
    add('line', {x1: x(at), x2: x(at), y1: T, y2: H - B, stroke: 'var(--ink)'});
    const r = rows.find(r => r.week === at);
    if (r) for (const l of lines) if (l.of(r) != null) add('circle', {cx: x(at), cy: y(l.of(r)), r: 4, fill: `var(--${l.color})`, stroke: 'var(--panel)', 'stroke-width': 2});
  }
  svg.onpointermove = p => { const w = Math.round(first + (p.offsetX - L) / (W - L - R) * (SHOWN - 1)); at = Math.min(rows.at(-1).week, Math.max(rows[0].week, w)); draw(); };
  svg.onpointerleave = () => { at = null; draw(); };
}

let shownUpTo = Infinity;
function draw() {
  const seen = weeks.filter(w => w.week <= shownUpTo);
  if (!seen.length) return;
  const now = seen.at(-1), first = live ? Math.max(0, now.week - SHOWN + 1) : weeks[0].week;
  const rows = seen.filter(w => w.week >= first);
  chart('miss', rows, first, {least: 8, digits: 0, lines: [{of: r => r.miss_first, color: 'first'}, {of: r => r.miss, color: 'loop'}]});
  chart('surprise', rows, first, {least: 6, digits: 0, limit: {v: ALARM, name: 'Retrain'}, lines: [{of: r => r.surprise, color: 'loop'}]});
  chart('shift', rows, first, {least: 0.4, digits: 1, limit: {v: SHIFTED, name: 'Shifted'}, lines: [{of: r => r.shift, color: 'loop'}]});
  const r = rows.find(r => r.week === at);
  $('hover').textContent = r ? `Week ${r.week.toLocaleString()}: ${r.miss} points off with the loop, ${r.miss_first} with the first model. Market: ${MARKET[r.market].toLowerCase()}.` : '';
  $('loopNow').textContent = now.miss.toFixed(1);
  $('firstNow').textContent = now.miss_first.toFixed(1);
  $('modelNow').textContent = now.model;
}
function lists() {
  const upTo = Math.min(shownUpTo, weeks.at(-1)?.week ?? 0);
  $('events').replaceChildren(...events.filter(e => e.week <= upTo).slice(-60).reverse().map(e => {
    const li = document.createElement('li'), s = document.createElement('span'), d = document.createElement('div');
    s.textContent = `Week ${e.week.toLocaleString()}`; d.textContent = say(e); li.append(s, d); return li;
  }));
  if (document.querySelector('details').open) $('rows').replaceChildren(...weeks.filter(w => w.week <= upTo).slice(-SHOWN).reverse().map(w => {
    const tr = document.createElement('tr');
    for (const v of [w.week, MARKET[w.market], w.model, w.miss, w.miss_first, w.surprise ?? '–', w.shift]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    return tr;
  }));
}
document.querySelector('details').ontoggle = lists;

const buttons = Object.entries(NAMES).map(([kind, name]) => {
  const b = document.createElement('button'); b.textContent = name; b.dataset.kind = kind; $('shocks').append(b); return b;
});

if (live) {
  let last = -1, wait = 5;
  const refresh = async () => {
    try {
      const r = await fetch(`api/state?after=${last}`);
      if (!r.ok) throw Error(r.status);
      const s = await r.json();
      if (s.week < last) { weeks = []; events = []; last = -1; return refresh(); }   // the server started over
      if (s.weeks.length && s.weeks[0].week > last + 1) { weeks = []; events = []; }   // away for a long time
      weeks = weeks.concat(s.weeks).slice(-200); events = events.concat(s.events).slice(-400);
      last = s.week; wait = s.week_seconds;
      const busy = s.shock && s.shock.kind !== 'normal', stuck = s.age > Math.max(60, 6 * wait);
      $('status').textContent = stuck ? `The loop has not moved for ${Math.round(s.age)} seconds.` : `Live. Week ${s.week.toLocaleString()}, one simulated week every ${wait} seconds.`;
      const left = busy ? Math.max(1, Math.ceil((s.shock.until - s.week) * wait / 60)) : 0;
      $('note').textContent = busy ? `Running now: ${NAMES[s.shock.kind].toLowerCase()}. You can change the market again in about ${left} minute${left > 1 ? 's' : ''}.` : s.asked ? 'Your change starts next week.' : 'Pick a change. It lasts 60 simulated weeks.';
      buttons.forEach(b => { b.disabled = busy || !!s.asked || !s.shock; b.ariaPressed = String(b.dataset.kind === (busy ? s.shock.kind : s.asked)); });
      draw(); lists();
    } catch { $('status').textContent = 'Can\'t reach the pipeline. Trying again.'; }
  };
  const tick = async () => { if (!document.hidden) await refresh(); setTimeout(tick, Math.max(1, wait) * 1000); };
  document.addEventListener('visibilitychange', () => document.hidden || refresh());
  buttons.forEach(b => b.onclick = async () => {
    buttons.forEach(x => x.disabled = true);
    const r = await fetch('api/shock', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({kind: b.dataset.kind})}).catch(() => null);
    await refresh();
    if (!r || !r.ok) $('note').textContent = r?.status === 409 ? 'Someone else has just changed the market. Watch that one first.' : 'That didn\'t go through. Try again.';
  });
  tick();
} else {
  $('player').hidden = false;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = () => { $('seek').value = shownUpTo; $('play').textContent = playing ? 'Pause' : 'Play'; draw(); lists(); };
  const open = kind => {
    ({weeks, events} = window.RECORDINGS[kind]);
    const end = weeks.at(-1).week, change = weeks.find(w => w.market !== 'normal').week;
    $('seek').min = weeks[0].week; $('seek').max = end;
    shownUpTo = playing ? change - 5 : end;
    buttons.forEach(b => b.ariaPressed = String(b.dataset.kind === kind));
    $('status').textContent = 'Recording of the real pipeline running in Docker. On a server, this page is live.';
    show();
  };
  setInterval(() => { if (!playing) return; if (shownUpTo >= weeks.at(-1).week) playing = false; else shownUpTo++; show(); }, 160);
  $('play').onclick = () => { playing = !playing; if (playing && shownUpTo >= weeks.at(-1).week) shownUpTo = weeks[0].week; show(); };
  $('seek').oninput = () => { playing = false; shownUpTo = +$('seek').value; show(); };
  buttons.forEach(b => b.onclick = () => { playing = !matchMedia('(prefers-reduced-motion: reduce)').matches; open(b.dataset.kind); });
  open('rates');
}
const resized = new ResizeObserver(draw); resized.observe($('miss'));
}

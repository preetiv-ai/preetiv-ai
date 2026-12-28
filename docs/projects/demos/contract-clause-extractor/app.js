{
const $ = i => document.getElementById(i), h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const parsed = SAMPLES.map(s => ({ name: s.name, ...Engine.parseGold(s.src) }));
const KINDS = [['all', 'All'], ['obligation', 'Must do'], ['prohibition', 'Must not do'], ['right', 'May do']];
let text = '', res = null, filter = 'all';
$('sample').innerHTML = parsed.map((s, i) => `<option value="${i}">${h(s.name)}</option>`).join('') + '<option value="own" hidden>Your own text</option>';

function drawDoc() {
  const marks = [
    ...res.obligations.map(x => [x.start, x.end, x.type === 'right' ? 'R' : 'O']),
    ...res.parties.map(x => [x.start, x.end, 'P']),
    ...res.dates.map(x => [x.start, x.end, 'D']),
  ].sort((a, b) => a[0] - b[0]);
  const cuts = [...new Set([0, text.length, ...marks.flatMap(m => [m[0], m[1]])])].sort((a, b) => a - b);
  let next = 0, live = [];
  $('doc').innerHTML = cuts.slice(0, -1).map((a, i) => {
    while (next < marks.length && marks[next][0] <= a) live.push(marks[next++]);
    live = live.filter(m => m[1] > a);
    return `<span data-s="${a}" class="${live.map(m => m[2]).join(' ')}">${h(text.slice(a, cuts[i + 1]))}</span>`;
  }).join('');
  $('doc').scrollTop = 0;
}
function drawObs() {
  const count = k => (k === 'all' ? res.obligations : res.obligations.filter(o => o.type === k)).length;
  $('filters').innerHTML = KINDS.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === filter}">${n} (${count(k)})</button>`).join('');
  $('obs').innerHTML = res.obligations.filter(o => filter === 'all' || o.type === filter).map(o =>
    `<tr><td>${h(o.owner)}</td><td><button type="button" data-go="${o.start}" data-end="${o.end}">${h(o.text)}</button></td><td>${h(o.deadline || '')}${o.condition ? `<div class="soft">${h(o.condition)}</div>` : ''}</td></tr>`
  ).join('') || '<tr><td colspan="3">None found.</td></tr>';
}
function show(t) {
  text = t.replace(/\r\n?/g, '\n');
  res = Engine.extract(text);
  filter = 'all';
  drawDoc(); drawObs();
  $('msg').textContent = '';
  $('parties').innerHTML = res.parties.map(p => `<tr><td>${h(p.text)}</td><td>${h(p.alias || '')}</td></tr>`).join('')
    || '<tr><td colspan="2">None found. Duties need named parties, written like: between Acme Limited ("Supplier") and Bay Limited ("Client").</td></tr>';
  $('dates').innerHTML = res.dates.map(d => `<tr><td>${h(d.text)}${d.value ? `<div class="soft">${d.value}</div>` : ''}</td><td>${h(d.role)}</td></tr>`).join('') || '<tr><td colspan="2">None found.</td></tr>';
}
function openPaste(open) { $('paste').hidden = !open; $('own').setAttribute('aria-expanded', open); }
function runOwn() { if ($('text').value.trim()) { $('sample').value = 'own'; show($('text').value); } }

$('sample').onchange = e => { if (e.target.value !== 'own') { show(parsed[e.target.value].text); openPaste(false); } };
$('own').onclick = () => { openPaste($('paste').hidden); if (!$('paste').hidden) $('text').focus(); };
$('run').onclick = runOwn;
$('file').onchange = async e => { const f = e.target.files[0]; if (f) { $('text').value = await f.text(); runOwn(); } };
$('filters').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { filter = b.dataset.k; drawObs(); $('filters').querySelector(`[data-k=${filter}]`).focus(); } };
$('obs').onclick = e => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  for (const s of $('doc').children) s.classList.toggle('hit', +s.dataset.s >= +b.dataset.go && +s.dataset.s < +b.dataset.end);
  const x = $('doc').querySelector('.hit');
  if (x) { $('doc').scrollTop += x.getBoundingClientRect().top - $('doc').getBoundingClientRect().top - 60; $('doc').scrollIntoView({ block: 'nearest' }); }
};

const copy = async (t, n) => { try { await navigator.clipboard.writeText(t); $('msg').textContent = n + ' copied.'; } catch { $('msg').textContent = 'Your browser blocked copying.'; } };
// Quote every cell, and stop a spreadsheet running contract text as a formula.
const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
$('csv').onclick = () => copy([['Who', 'Type', 'What', 'When', 'Condition'], ...res.obligations.map(o => [o.owner, o.type, o.text, o.deadline, o.condition])].map(r => r.map(cell).join(',')).join('\n'), 'CSV');
$('json').onclick = () => copy(JSON.stringify(res, null, 2), 'JSON');

const total = {}, errs = [];
for (const s of parsed) {
  const r = Engine.score(s.text, s.gold, Engine.extract(s.text));
  for (const k in r.counts) { total[k] ??= [0, 0, 0]; r.counts[k].forEach((n, i) => (total[k][i] += n)); }
  r.errors.forEach(([w, x]) => errs.push(`${w} in ${s.name}: "${x.text}"${x.owner ? ` (${x.owner})` : ''}`));
}
const pc = x => (isFinite(x) ? Math.round(x * 100) + '%' : 'n/a');
$('score').innerHTML = Object.entries(total).map(([k, [tp, fp, fn]]) => `<tr><td>${k}</td><td>${pc(tp / (tp + fp))}</td><td>${pc(tp / (tp + fn))}</td><td>${pc(2 * tp / (2 * tp + fp + fn))}</td></tr>`).join('');
$('errors').innerHTML = errs.map(e => `<li>${h(e)}</li>`).join('') || '<li>Nothing.</li>';

// On claude.ai an update reloads the page; this puts back what the reader had open.
const hot = window.claude?.hot;
const start = d => {
  if (d?.own) { $('text').value = d.own; openPaste(true); }
  if (d?.pick === 'own' && d.own) return runOwn();
  const i = parsed[d?.pick] ? d.pick : 0;
  $('sample').value = i; show(parsed[i].text);
};
hot?.snapshot?.(() => ({ own: $('text').value, pick: $('sample').value }));
hot?.ready ? hot.ready(start) : start(hot?.data);
}

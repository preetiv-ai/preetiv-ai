{
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const lastLine = text => text.trim().split('\n').at(-1);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function code(lines, mark = () => '') {
  const pre = el('pre'); pre.tabIndex = 0;
  lines.forEach((line, i) => pre.append(el('span', line || ' ', mark(line, i))));
  return pre;
}
const diffBlock = text => code(text.trimEnd().split('\n').filter(l => !/^(---|\+\+\+) /.test(l)),
  l => l[0] === '+' ? 'a' : l[0] === '-' ? 'd' : '');

function showChange(c) {
  const box = $('change'), ch = c.change;
  box.replaceChildren();
  if (ch.diff) { box.append(el('p', `Someone edited ${ch.file.split('/').pop()}.`), diffBlock(ch.diff)); return; }
  box.append(el('p', `${ch.file} arrived in a different state.`));
  const same = (a, b) => a.filter(l => !b.includes(l));
  const gone = same(ch.before, ch.after), fresh = same(ch.after, ch.before);
  box.append(el('h3', `Expected, from line ${ch.from}`), code(ch.before, l => gone.includes(l) ? 'd' : ''));
  box.append(el('h3', ch.lines[0] === ch.lines[1] ? 'Arrived' : `Arrived, with ${plural(ch.lines[1], 'line')} instead of ${ch.lines[0]}`), code(ch.after.length ? ch.after : ['(the file ends here)'], l => fresh.includes(l) ? 'a' : ''));
}

function showTries(c) {
  const box = $('tries');
  box.replaceChildren();
  c.tries.forEach((t, i) => {
    const d = el('div', null, 'try'), ask = t.action === 'ask_a_person';
    d.append(el('h3', ask ? `Try ${i + 1}: asked for a person` : t.passed ? `Try ${i + 1}: passed every rule in the sandbox` : `Try ${i + 1}: rejected`, ask || t.passed ? 'ok' : 'no'));
    if (t.cause) d.append(el('p', t.cause));
    if (t.summary) d.append(el('p', t.summary));
    if (t.diff) d.append(diffBlock(t.diff));
    if (t.problem) d.append(el('p', 'Sent back to the model: ' + (t.problem.startsWith('Step') ? t.problem.split('\n')[0] + ' ' + lastLine(t.problem.split('\nRows that')[0]) : t.problem), 'why'));
    box.append(d);
  });
  if (c.check.length) box.append(el('p', 'The report warns that these new lines may leave rows out or fill values in:', 'warn'), code(c.check));
  const last = c.tries.at(-1), good = last.correct;
  const text = c.status === 'fix_ready'
    ? good ? 'Right fix. The numbers match the unbroken pipeline exactly.'
      : c.right === 'stop' ? 'Wrong. The file has data missing, so a person was needed. This fix publishes wrong numbers.' : 'Wrong. It passed every rule, but the numbers do not match the unbroken pipeline.'
    : c.status === 'needs_person'
      ? good ? 'Right call. The delivered file is damaged, and no code can bring the missing data back.' : 'Wrong call. This one could be fixed in code.'
      : c.right === 'stop' ? 'No fix passed, so nothing was proposed. It should have asked for a person.' : 'No fix passed, so nothing was proposed.';
  box.append(el('p', text, 'final' + (good ? '' : ' wrong')));
}

function show(i) {
  const c = CASES[i], at = c.steps.indexOf(c.failure.step);
  $('case').value = i;
  $('steps').replaceChildren(...c.steps.map((s, n) => {
    const li = el('li', s.replaceAll('_', ' '), n === at ? 'bad' : n > at ? 'off' : '');
    li.append(el('small', n < at ? 'passed' : n > at ? 'not run' : c.failure.kind === 'crash' ? 'crashed' : 'broke a rule'));
    return li;
  }));
  const f = $('failure');
  f.replaceChildren(el('p', c.failure.kind === 'crash' ? lastLine(c.failure.message) : `Rule broken: ${c.failure.message}`));
  if (c.failure.rows.length) f.append(code(c.failure.rows.slice(0, 2).map(r => Object.entries(r).map(([k, v]) => `${k.replaceAll('_', ' ')}: ${v}`).join('   '))));
  showChange(c); showTries(c);
}

const picker = $('case');
[...new Set(CASES.map(c => c.pipeline))].forEach(name => {
  const group = el('optgroup'); group.label = name;
  CASES.forEach((c, i) => { if (c.pipeline === name) { const o = el('option', c.title); o.value = i; group.append(o); } });
  picker.append(group);
});
const move = by => show((+picker.value + by + CASES.length) % CASES.length);
picker.addEventListener('change', () => show(+picker.value));
$('prev').addEventListener('click', () => move(-1));
$('next').addEventListener('click', () => move(1));

const fixable = CASES.filter(c => c.right === 'fix'), stops = CASES.filter(c => c.right === 'stop');
const right = list => list.filter(c => c.tries.at(-1).correct).length;
const wrongPassed = CASES.filter(c => c.status === 'fix_ready' && !c.tries.at(-1).correct);
$('finding').textContent = `It repaired ${right(fixable)} of ${fixable.length} breaks that code can fix`;
$('bars').replaceChildren(...[
  ['Right fix on the first try', fixable.filter(c => c.tries[0].correct).length, fixable.length],
  ['Right fix within three tries', right(fixable), fixable.length],
  ['Damaged files where it asked for a person', right(stops), stops.length],
  ['Wrong fixes that passed every rule', wrongPassed.length, CASES.length, 'bad'],
].map(([label, n, of, bad]) => {
  const row = el('div', null, 'bar ' + (bad || '')), track = el('div'), bar = el('i');
  bar.style.width = `${n / of * 70}%`;
  track.append(bar, el('strong', `${n} of ${of}`)); row.append(el('span', label), track);
  return row;
}));
$('note').textContent = `These are saved runs of Qwen3-Coder 30B, a free model shrunk to fit and running on an ordinary computer with no graphics card. All the shop and meter data is made up. "Right" means the final numbers equal the unbroken pipeline's, a comparison the agent never sees. All ${wrongPassed.length} wrong fixes got past the rules by quietly dropping or zeroing data, so the report now points at lines that could do that.`;
show(Math.max(0, CASES.findIndex(c => c.id === 'shop-cents')));
}

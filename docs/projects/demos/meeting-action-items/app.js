{
  const $ = (id) => document.getElementById(id);
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const samples = globalThis.SAMPLE_MEETINGS;
  let result, items = [], who = null, removed = null;

  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const say = (text) => { $('msg').textContent = text; };

  function load(text, date) {
    result = ActionItems.extract(text, { date, model: globalThis.ACTION_MODEL });
    items = result.items; who = null; removed = null;
    say('');
    drawDoc(); draw();
  }

  // Transcript, with every sentence that supports an item marked.
  function drawDoc() {
    const marks = new Set(items.flatMap((x) => x.evidence.map((e) => `${e.turn}|${e.text}`)));
    $('doc').replaceChildren(...result.turns.map((t, n) => {
      const p = make('p', {}, make('b', {}, t.speaker, make('span', { textContent: t.time ?? '' })));
      for (const s of ActionItems.sentences(t.text)) {
        const key = `${n}|${s}`;
        const e = make(marks.has(key) ? 'mark' : 'span', { textContent: s });
        e.dataset.key = key;
        p.append(e, ' ');
      }
      return p;
    }));
    $('doc').scrollTop = 0;
  }

  function show(evidence) {
    const keys = new Set(evidence.map((e) => `${e.turn}|${e.text}`));
    let first = null;
    for (const e of $('doc').querySelectorAll('[data-key]')) {
      const hit = keys.has(e.dataset.key);
      e.classList.toggle('hit', hit && e.tagName === 'MARK');
      if (hit) first ??= e;
    }
    if (!first) return;
    $('doc').scrollTop += first.getBoundingClientRect().top - $('doc').getBoundingClientRect().top - 60;
    if (matchMedia('(max-width:760px)').matches) $('doc').scrollIntoView();
  }

  const fit = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };

  function card(x) {
    const task = make('textarea', { value: x.task, rows: 1, ariaLabel: 'Task' });
    task.oninput = () => { x.task = task.value; fit(task); };
    const owner = make('input', { value: x.owners.join(', '), placeholder: 'No owner yet', className: x.owners.length ? '' : 'none' });
    owner.setAttribute('list', 'people');
    owner.onchange = () => { x.owners = owner.value.split(/,| and /).map((s) => s.trim()).filter(Boolean); draw(); };
    const due = make('input', { type: 'date', value: x.due?.date ?? '' });
    due.onchange = () => { x.due = due.value ? { date: due.value, text: x.due?.text ?? due.value } : null; };
    const quote = make('button', { type: 'button', className: 'quote', textContent: `${x.evidence[0].speaker}: "${x.evidence[0].text}"${x.evidence.length > 1 ? ` and ${x.evidence.length - 1} more` : ''}`, title: 'Show in transcript' });
    quote.onclick = () => show(x.evidence);
    const drop = make('button', { type: 'button', textContent: 'Remove' });
    drop.onclick = () => { removed = [items.indexOf(x), x]; items.splice(removed[0], 1); draw(); say('Removed.'); };
    const note = [x.due ? `Said as "${x.due.text}"` : 'No date mentioned', x.confidence < 0.7 ? 'worth checking' : ''].filter(Boolean).join(', ');
    return make('li', {}, task, make('div', { className: 'meta' }, make('label', {}, 'Owner', owner), make('label', {}, 'Due', due)),
      quote, make('div', { className: 'foot' }, make('span', { className: 'soft', textContent: note }), drop));
  }

  const shown = () => items.filter((x) => who === null || (who === '' ? !x.owners.length : x.owners.includes(who)));

  function draw() {
    const names = [...new Set(items.flatMap((x) => x.owners))];
    if (who && !names.includes(who)) who = null;
    if (who === '' && items.every((x) => x.owners.length)) who = null;
    const chip = (label, value) => { const b = make('button', { type: 'button', textContent: label, ariaPressed: String(who === value) }); b.onclick = () => { who = value; draw(); }; return b; };
    $('who').replaceChildren(...(items.length > 1 ? [chip('Everyone', null), ...names.map((n) => chip(n, n)), ...(items.some((x) => !x.owners.length) ? [chip('No owner', '')] : [])] : []));
    $('count').textContent = !result.turns.length ? 'No speakers found. Each line needs "Name: text".' : items.length ? `${items.length} action item${items.length > 1 ? 's' : ''}` : 'No action items found';
    $('list').replaceChildren(...shown().map(card));
    $('list').querySelectorAll('textarea').forEach(fit);
    $('undo').hidden = !removed;
    $('maybe').hidden = !result.maybe.length;
    $('maybe').querySelector('ul').replaceChildren(...result.maybe.map((m) => {
      const add = make('button', { type: 'button', className: 'add', textContent: 'Add' });
      add.onclick = () => { items.push({ task: m.text, owners: [], due: null, confidence: m.score, evidence: [m] }); result.maybe = result.maybe.filter((o) => o !== m); drawDoc(); draw(); };
      const text = make('button', { type: 'button', className: 'quote', textContent: `${m.speaker}: "${m.text}"`, title: 'Show in transcript' });
      text.onclick = () => { drawDoc(); const e = [...$('doc').querySelectorAll('[data-key]')].find((n) => n.dataset.key === `${m.turn}|${m.text}`); if (e) e.replaceWith(Object.assign(make('mark', { textContent: m.text }), { className: 'hit' })); const h = $('doc').querySelector('.hit'); if (h) $('doc').scrollTop += h.getBoundingClientRect().top - $('doc').getBoundingClientRect().top - 60; };
      return make('li', {}, text, add);
    }));
    for (const id of ['csv', 'md']) $(id).disabled = !items.length;
  }

  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); say(`Copied ${what}.`); }
    catch { say('The browser blocked copying. Select the text by hand.'); }
  }

  document.body.append(make('datalist', { id: 'people' }));
  $('sample').append(...samples.map((s) => make('option', { value: s.id, textContent: s.title })));
  const pick = () => {
    const s = samples.find((x) => x.id === $('sample').value);
    load(s.text, s.date);
    $('people').replaceChildren(...result.people.map((n) => make('option', { value: n })));
  };
  const run = () => {
    if (!$('text').value.trim()) { $('text').focus(); return; }
    load($('text').value, $('date').value || undefined);
    $('people').replaceChildren(...result.people.map((n) => make('option', { value: n })));
  };
  $('sample').onchange = pick;
  $('own').onclick = () => { const open = $('paste').hidden; $('paste').hidden = !open; $('own').setAttribute('aria-expanded', String(open)); if (open) $('text').focus(); };
  $('run').onclick = run;
  // A date written in the transcript fills the date box, otherwise it is today.
  const guessDate = () => { $('date').value = ActionItems.parseTranscript($('text').value).date ?? ($('date').value || today()); };
  $('text').oninput = guessDate;
  $('file').onchange = async () => { const f = $('file').files[0]; if (f) { $('text').value = await f.text(); guessDate(); run(); } };
  $('csv').onclick = () => copy(ActionItems.toCSV(shown()), 'as CSV');
  $('md').onclick = () => copy(ActionItems.toMarkdown(shown()), 'as a checklist');
  $('undo').onclick = () => { items.splice(removed[0], 0, removed[1]); removed = null; draw(); say(''); };
  addEventListener('resize', () => $('list').querySelectorAll('textarea').forEach(fit));

  const bars = (id, rows) => $(id).append(...rows.map(([label, v]) => { const i = make('i'); i.style.setProperty('--w', `${v}%`); return make('div', { className: 'r' }, make('span', { textContent: label }), make('b', { textContent: `${v}%` }), i); }));
  bars('b1', [['Action items found', 73], ['Listed items that were right', 73], ['Right owner, when found', 94], ['Right due date, when found', 69]]);
  bars('b2', [['Rules alone', 5], ['Trained model, one sentence at a time', 29], ['Trained model, with neighbouring sentences', 32]]);
  pick();
  document.fonts?.ready.then(() => $('list').querySelectorAll('textarea').forEach(fit));
}

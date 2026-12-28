{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const { map, flights, messages } = DATA, CITIES = Object.keys(map.cities);
  const EXAMPLES = [[17, 'A retirement tour'], [12, 'Mum joins in Berlin'], [4, 'Paris gets what is left'], [13, 'Ending in Athens'],
    [6, 'Friends in Rome'], [22, 'A wedding and a christening'], [24, 'A long conference'], [25, 'Going round in circles'], [26, 'A birthday on day 2']];
  const copy = x => JSON.parse(JSON.stringify(x));
  const RULES = m => {
    const f = m.form;
    return { ...copy(f), stays: Object.fromEntries(f.stays.map(s => [s.city, s.days])) };
  };
  let state, sample = null, reading = false;

  const same = (a, b) => a.join() === b.join();
  const can = (a, b) => flights.some(p => (same(p, [a, b]) || same(p, [b, a])) && !state.gone.some(g => same(g, p)));

  function load(i) {
    const m = messages[i];
    state = { example: i, words: m.message, rules: copy(m.read ?? RULES(m)), gone: [], misread: !m.right, note: '' };
    if (m.right) state.note = `Rules read by ${DATA.model}, a small model.`;
    else {
      const words = r => Solver.each(r).map(x => x[0]), got = words(state.rules), want = words(RULES(m));
      const list = (a, b) => a.filter(x => !b.includes(x)).join('; ');
      const missed = list(want, got), added = list(got, want);
      state.note = m.read ? `${DATA.model}, a small model, misread this one.${missed ? ` It missed: ${missed}.` : ''}${added ? ` It added: ${added}.` : ''}`
        : `${DATA.model} could not fill in the form for this one. These are the right rules.`;
      state.misread = !!m.read;
    }
  }

  // Checks a form filled in by a model, as Rules.from_form does in Python.
  function fromForm(f) {
    const city = c => { if (!CITIES.includes(c)) throw new Error(`${c} is not on this map`); return c; };
    const day = (n, empty) => { if (n == null && empty) return null; if (!Number.isInteger(n) || n < 1 || n > 60) throw new Error(`${n} is not a number of days`); return n; };
    const stays = {};
    for (const s of f.stays) {
      if (city(s.city) in stays) throw new Error(`${s.city} is listed twice`);
      stays[s.city] = day(s.days, true);
    }
    if (!Object.keys(stays).length) throw new Error('No cities were found');
    const known = c => { if (!(city(c) in stays)) throw new Error(`${c} has a rule but is not visited`); return c; };
    const events = f.events.map(e => {
      if (day(e.from) > day(e.to)) throw new Error('An event ends before it starts');
      return { city: known(e.city), from: e.from, to: e.to, whole: e.whole === true || e.from === e.to };
    });
    return { total: day(f.total, true), stays, events, first: f.first ? known(f.first) : null, last: f.last ? known(f.last) : null,
      before: f.before.map(([a, b]) => [known(a), known(b)]) };
  }

  // Numbers in the message that are in no rule, as unused_numbers does in Python.
  function unused(words, r) {
    const small = 'two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(' ');
    const said = [...(words.match(/\d+/g) ?? []).map(Number), ...small.flatMap((w, i) => RegExp(`\\b${w}\\b`, 'i').test(words) ? [i + 2] : [])];
    const used = [r.total, Object.keys(r.stays).length, ...Object.values(r.stays), ...r.events.flatMap(e => [e.from, e.to])];
    return [...new Set(said)].filter(n => !used.includes(n)).sort((a, b) => a - b);
  }

  const options = (list, now, empty) => (empty ? `<option value="">${empty}</option>` : '') +
    list.map(c => `<option${c === now ? ' selected' : ''}>${esc(c)}</option>`).join('');

  function drawRules() {
    const r = state.rules, cities = Object.keys(r.stays), out = CITIES.filter(c => !cities.includes(c));
    const num = (id, v, label) => `<input type="number" min="1" max="60" id="${id}" value="${v ?? ''}" placeholder="any" aria-label="${label}">`;
    const x = (id, label) => `<button class="x" id="${id}" aria-label="Remove ${esc(label)}">×</button>`;
    $('rules').innerHTML = `<div class="rule"><b>Whole trip</b>${num('total', r.total, 'Days in the whole trip')} days</div>` +
      cities.map((c, i) => `<div class="rule"><b>${esc(c)}</b>${num(`stay-${i}`, r.stays[c], `Days in ${c}`)} days${x(`nostay-${i}`, c)}</div>`).join('') +
      r.events.map((e, i) => `<div class="rule"><select id="ecity-${i}" aria-label="City of the event">${options(cities, e.city)}</select>
        day ${num(`efrom-${i}`, e.from, 'First day')} to ${num(`eto-${i}`, e.to, 'Last day')}
        <select id="ewhole-${i}" aria-label="How much of the event"><option value="1">every day</option><option value=""${e.whole ? '' : ' selected'}>any one day</option></select>${x(`noevent-${i}`, 'event')}</div>`).join('') +
      `<div class="rule"><label for="first">Start in</label><select id="first">${options(cities, r.first, 'any city')}</select>
        <label for="last">Finish in</label><select id="last">${options(cities, r.last, 'any city')}</select></div>` +
      r.before.map((p, i) => `<div class="rule"><select id="ba-${i}" aria-label="Earlier city">${options(cities, p[0])}</select> before
        <select id="bb-${i}" aria-label="Later city">${options(cities, p[1])}</select>${x(`nobefore-${i}`, 'order')}</div>`).join('') +
      `<div class="row" style="padding-top:10px"><select id="addcity" aria-label="Add a city">${options(out, null, 'Add a city')}</select>
        <button id="addevent">Add a date</button>${cities.length > 1 ? '<button id="addbefore">Add an order</button>' : ''}</div>`;
    $('status').innerHTML = esc(state.note) + (state.misread ? ' <button id="fix">Use the right rules</button>' : '');
    $('read').disabled = reading;
    $('read').textContent = reading ? 'Reading…' : 'Read with Claude';
    $('cancel').innerHTML = '<option value="">Choose a flight</option>' + flights.map((p, i) => state.gone.some(g => same(g, p)) ? '' : `<option value="${i}">${p.join(' – ')}</option>`).join('');
    $('gone').innerHTML = state.gone.map((p, i) => `<button id="restore-${i}">Restore ${p.join(' – ')}</button>`).join('');
  }

  function drawPlan() {
    const r = state.rules, plan = Solver.solve(r, can), at = map.cities;
    const line = ([a, b], more) => `<line x1="${at[a][0]}" y1="${at[a][1]}" x2="${at[b][0]}" y2="${at[b][1]}" ${more}/>`;
    const left = new Set(['Lisbon', 'Dublin', 'London', 'Paris']);
    $('map').setAttribute('viewBox', '50 130 890 660');
    $('map').innerHTML = `<path d="${map.land}" fill="var(--land)"/>` +
      flights.map(p => line(p, `stroke="var(--mid)" stroke-width="2" ${can(...p) ? '' : 'stroke-dasharray="3 9" opacity=".5"'}`)).join('') +
      (plan ?? []).slice(1).map((s, i) => line([plan[i].city, s.city], 'stroke="var(--hot)" stroke-width="8" stroke-linecap="round"')).join('') +
      CITIES.map(c => {
        const [x, y] = at[c], n = plan ? plan.findIndex(s => s.city === c) + 1 : 0, wanted = c in r.stays, big = wanted ? 17 : 6;
        return `<circle cx="${x}" cy="${y}" r="${big}" fill="${n ? 'var(--hot)' : wanted ? 'var(--ink)' : 'var(--mid)'}"/>` +
          (n ? `<text class="n" x="${x}" y="${y + 7}" text-anchor="middle">${n}</text>` : '') +
          `<text x="${x + (left.has(c) ? -1 : 1) * (big + 6)}" y="${y + 7}" text-anchor="${left.has(c) ? 'end' : 'start'}">${c}</text>`;
      }).join('');
    if (plan) {
      const days = plan.at(-1).to;
      $('out').innerHTML = `<h3>${days} days, ${plan.length} ${plan.length === 1 ? 'city' : 'cities'}, every rule kept</h3>` + plan.map(s =>
        `<div class="stop"><span>${s.city}</span><div class="track"><div class="bar" style="left:${(s.from - 1) / days * 100}%;width:${(s.to - s.from + 1) / days * 100}%">${s.from === s.to ? s.from : `${s.from}–${s.to}`}</div></div></div>`).join('') +
        '<p>Numbers are days of the trip. A flight day counts for both cities.</p>';
      return;
    }
    const { rules, fixes } = Solver.explain(r, can);
    $('out').innerHTML = `<h3>No route can keep all of these</h3><ul>${rules.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` +
      (fixes.length ? `<h3>${fixes.length > 1 ? 'Give up any one of these' : 'Give this up'} to make it work</h3><div class="row">${fixes.map(w => `<button data-drop="${esc(w)}">${esc(w)}</button>`).join('')}</div>`
        : '<p>Giving up one rule is not enough. There is more than one clash.</p>');
  }

  function draw() { drawRules(); drawPlan(); }

  function changed() {
    state.note = 'Rules changed by you.';
    state.misread = false;
    const id = document.activeElement?.id;
    draw();
    if (id) $(id)?.focus();
  }

  $('rules').addEventListener('change', ev => {
    const r = state.rules, cities = Object.keys(r.stays), v = ev.target.value, [what, i] = ev.target.id.split('-');
    const n = v === '' ? null : Math.min(60, Math.max(1, Math.round(Number(v)) || 1)), e = r.events[i], p = r.before[i];
    if (what === 'total') r.total = n;
    if (what === 'stay') r.stays[cities[i]] = n;
    if (what === 'ecity') e.city = v;
    if (what === 'efrom') { e.from = n ?? 1; e.to = Math.max(e.to, e.from); }
    if (what === 'eto') { e.to = n ?? e.from; e.from = Math.min(e.to, e.from); }
    if (what === 'ewhole') e.whole = !!v;
    if (what === 'first' || what === 'last') r[what] = v || null;
    if (what === 'ba') p[0] = v;
    if (what === 'bb') p[1] = v;
    if (what === 'addcity' && v) r.stays[v] = 3;
    changed();
  });
  $('rules').addEventListener('click', ev => {
    const r = state.rules, cities = Object.keys(r.stays), [what, i] = ev.target.id.split('-');
    if (what === 'nostay') {
      if (cities.length === 1) return;
      const c = cities[i];
      delete r.stays[c];
      r.events = r.events.filter(e => e.city !== c);
      r.before = r.before.filter(p => !p.includes(c));
      for (const k of ['first', 'last']) if (r[k] === c) r[k] = null;
    } else if (what === 'noevent') r.events.splice(i, 1);
    else if (what === 'nobefore') r.before.splice(i, 1);
    else if (what === 'addevent') r.events.push({ city: cities[0], from: 1, to: 1, whole: true });
    else if (what === 'addbefore') r.before.push([cities[0], cities[1]]);
    else return;
    changed();
  });
  $('out').addEventListener('click', ev => {
    const fix = Solver.each(state.rules).find(x => x[0] === ev.target.dataset.drop);
    if (fix) { state.rules = fix[1]; changed(); }
  });
  $('status').addEventListener('click', ev => {
    if (ev.target.id !== 'fix') return;
    state.rules = RULES(messages[state.example]);
    state.note = 'These are the right rules for this message.';
    state.misread = false;
    draw();
  });
  $('cancel').addEventListener('change', ev => { if (ev.target.value) { state.gone.push(flights[ev.target.value]); draw(); } });
  $('gone').addEventListener('click', ev => { if (ev.target.id) { state.gone.splice(ev.target.id.split('-')[1], 1); draw(); } });
  $('pick').addEventListener('change', ev => { if (ev.target.value === '') return; load(Number(ev.target.value)); $('words').value = state.words; draw(); });
  $('words').addEventListener('input', ev => { state.words = ev.target.value; $('pick').value = ''; });
  $('read').addEventListener('click', async () => {
    reading = true;
    draw();
    try {
      const { text } = await sample(`${DATA.prompt}\n\nThe only cities that can be used are: ${CITIES.join(', ')}.\n\n<<<${state.words}>>>\nReply with the JSON only.`);
      state.rules = fromForm(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)));
      const spare = unused(state.words, state.rules);
      state.note = `Rules read by Claude. Check them before you trust the route.${spare.length ? ` In your message but in no rule: ${spare.join(', ')}.` : ''}`;
      state.misread = false;
    } catch (err) {
      state.note = err?.code ? 'Claude could not be reached. You can still set the rules by hand.' : `That message could not be used. ${err.message}.`;
    }
    reading = false;
    draw();
  });

  // Results
  const right = g => g.right ?? 0, G = DATA.groups, B = G.benchmark, M = G.messages;
  const names = { alone: `${DATA.model} plans alone`, checked: 'Alone, then told its mistakes and tries again', first: `${DATA.model} reads, solver plans`,
    hybrid: 'The same, and asked again about any number it left out' };
  $('finding').textContent = `Alone, a small model gets ${right(B.alone)} of ${B.trips} trips right. With a solver it gets ${right(B.hybrid)}`;
  $('lead').textContent = `The solver is only as good as the rules it is given. The model read every rule correctly in just ${B.read_right} of the ${B.trips} benchmark trips and ${M.read_right} of the ${M.trips} everyday messages. Many slips did no harm, but check the rules before you trust a route.`;
  const show = (el, title, g) => {
    $(el).innerHTML = `<h3>${title}</h3>` + Object.keys(names).map(w => `<div class="score"><div><span>${names[w]}</span><span>${right(g[w])} of ${g.trips}</span></div>
      <div class="stack"><i class="right" style="width:${right(g[w]) / g.trips * 100}%"></i><i style="flex:1"></i></div></div>`).join('');
  };
  show('g1', `${B.trips} benchmark trips, 3 to 10 cities`, B);
  show('g2', `${M.trips} everyday messages, ${messages.filter(m => !m.possible).length} of them impossible`, M);
  $('cols').innerHTML = DATA.whole.map(w => { const p = Math.round(w.gemini / w.trips * 100); return `<div><b>${p}%</b><i style="height:${p * 2}px"></i><span>${w.cities}</span></div>`; }).join('');

  $('pick').innerHTML = '<option value="">Your own message</option>' + EXAMPLES.map(([i, name]) => `<option value="${i}">${name}</option>`).join('');
  const start = saved => {
    if (saved?.rules) state = saved; else load(EXAMPLES[0][0]);
    $('words').value = state.words;
    $('pick').value = messages[state.example]?.message === state.words ? state.example : '';
    draw();
  };
  start();
  window.claude?.hot?.snapshot?.(() => state);
  window.claude?.hot?.ready?.(start);
  window.claude?.use?.('sample').then(s => { sample = s; $('read').hidden = !s; });
}

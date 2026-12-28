// The page: runs the talks for the chosen group, replays them on the week table, and lets you edit people.
{
  const C = Calendar;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const clone = x => JSON.parse(JSON.stringify(x));
  const ROUNDS = 20, NAMES = ['Ana', 'Bo', 'Caro', 'Dan', 'Esi', 'Finn'], PLACE = { 0: 'Auckland', '-2': 'Sydney', '-5': 'Singapore' };
  let state = { group: 0, seed: 7, people: null, len: 2, view: -1, step: null };
  let run, best, table, timer = null, ask = null;

  // ---------- Groups ----------
  function load(keepStep) {
    let g = Groups[state.group];
    if (!g) {
      g = C.randomGroup(state.seed, { busy: 0.65, size: 4 });
      g.people.forEach((p, i) => { p.name = NAMES[i]; p.place = PLACE[p.ahead]; p.events.forEach(e => { e.title = e.move === null ? 'Busy' : 'Movable'; }); });
    }
    state.people = clone(g.people); state.len = g.len;
    if (state.view >= g.people.length) state.view = -1;
    work(keepStep);
  }
  function work(keepStep) {
    stop();
    run = Agents.negotiate(state.people, state.len, { rounds: ROUNDS });
    table = state.people.map(p => C.costs(p, state.len));
    best = C.best(state.people, table);
    state.step = keepStep ? Math.min(state.step ?? 0, run.log.length) : Math.min(1, run.log.length);
    draw();
  }

  // ---------- Drawing ----------
  function draw() { drawSetup(); drawWeek(); drawSide(); drawForm(); }

  function drawSetup() {
    $('group').innerHTML = [...Groups.map(g => g.name), 'Random group'].map((n, i) => `<option value="${i}"${i === state.group ? ' selected' : ''}>${n}</option>`).join('');
    $('len').value = state.len;
    $('tabs').innerHTML = [['What the scheduler sees', -1], ...state.people.map((p, i) => [`${esc(p.name)}'s calendar`, i])]
      .map(([t, i]) => `<button id="tab${i}" aria-pressed="${i === state.view}">${t}</button>`).join('');
    for (let i = -1; i < state.people.length; i++) $('tab' + i).onclick = () => { state.view = i; draw(); $('tab' + i).focus(); };
    const p = state.people[state.view];
    $('hint').textContent = !p ? 'Numbers are the times proposed so far, and initials mark times an agent suggested. Darker times look worse to the scheduler.'
      : `Only ${p.name}'s agent sees this. Striped events can move, and darker empty times are more trouble. Click an empty time to block it, or an event to remove it.`;
  }

  // What the scheduler believes after hearing the first `step` rounds.
  function belief(step) {
    const s = Agents.schedulerAgent(state.people, state.len);
    run.log.slice(0, step).forEach((r, i) => s.hear(i, r.slot, r.replies));
    return slot => state.people.reduce((sum, p, i) => sum + (s.ruledOut[i].has(slot) && !p.optional ? 1 : Math.min(1, s.guess(i, slot))), 0) / state.people.length;
  }

  function drawWeek() {
    const { people, len, view, step } = state, me = people[view], last = step === run.log.length;
    let lo = Math.min(...people.map(p => p.from - p.ahead * 2)), hi = Math.max(...people.map(p => p.to - p.ahead * 2));
    for (const r of run.log) { lo = Math.min(lo, r.slot % 48); hi = Math.max(hi, r.slot % 48 + len); }
    lo = Math.max(0, lo - lo % 2); hi = Math.min(48, hi + hi % 2);
    const guess = me ? null : belief(step);
    const past = run.log.slice(0, step), marks = new Map(), hints = new Map();
    past.forEach((r, i) => {
      marks.set(r.slot, i + 1);
      r.replies.forEach((x, k) => { if (x.suggest != null && (!me || k === view)) hints.set(x.suggest, (hints.get(x.suggest) ?? '') + people[k].name[0]); });
    });
    const now = past.at(-1)?.slot;
    let html = `<div class="day"></div>` + C.DAYS.map(d => `<div class="day">${d.slice(0, 3)}</div>`).join('');
    for (let h = lo; h < hi; h++) {
      const top = h % 2 ? '' : ' top';
      const theirs = me && me.ahead ? ` / ${C.clock((h + me.ahead * 2 + 48) % 48)}` : '';
      html += `<div class="hour${top}">${h % 2 ? '' : C.clock(h) + theirs}</div>`;
      for (let d = 0; d < 5; d++) {
        const s = d * 48 + h;
        let cls = 'cell' + top, tint = 0, inner = '';
        const ev = me?.events.find(e => s >= e.at && s < e.at + e.len);
        if (ev) { cls += ev.move == null ? ' ev' : ' ev soft-ev'; if (s === ev.at) inner = `<span>${esc(ev.title)}</span>`; }
        else if (me) { const { day, half } = C.local(me, s); const c = C.trouble({ ...me, events: [] }, s, 1).cost; tint = day < 0 || day > 4 || half < me.from || half >= me.to ? 24 : Math.min(16, c * 0.35); }
        else tint = Math.max(0, Math.min(60, (guess(s) - 0.2) * 85));
        if (marks.has(s)) {
          const deal = last && s === run.slot;
          inner += `<div class="mark${deal ? ' deal' : s === now ? ' now' : ''}" style="height:calc(${deal || s === now ? len : 1} * var(--h) - 2px)">${marks.get(s)}${deal ? ' Agreed' : ''}</div>`;
        }
        if (hints.has(s) && !me) inner += `<div class="sug">${esc([...new Set(hints.get(s))].join(''))}</div>`;
        html += me ? `<button class="${cls}" data-s="${s}" style="--t:${tint.toFixed(0)}" aria-label="${C.label(s)}, ${ev ? esc(ev.title) + ', remove' : 'free, block'}">${inner}</button>`
          : `<div class="${cls}" style="--t:${tint.toFixed(0)}">${inner}</div>`;
      }
    }
    $('week').innerHTML = html;
  }
  $('week').onclick = e => {
    const cell = e.target.closest('button[data-s]');
    if (!cell) return;
    const s = Number(cell.dataset.s), p = state.people[state.view], i = p.events.findIndex(x => s >= x.at && s < x.at + x.len);
    if (i >= 0) p.events.splice(i, 1); else p.events.push({ at: s, len: 1, title: 'Busy', move: null });
    work(true);
    $('week').querySelector(`[data-s="${s}"]`)?.focus();
  };

  const when = (slot, p) => C.label(slot) + (p?.ahead ? ` (${C.label(slot, p.ahead, true)} in ${p.place})` : '');

  function drawSide() {
    const { people, step } = state, total = run.log.length, r = run.log[step - 1], last = step === total;
    $('step').max = total; $('step').value = step;
    $('back').disabled = step === 0; $('next').disabled = last;
    $('play').textContent = timer ? 'Pause' : last && total ? 'Play again' : 'Play';
    $('say').textContent = !r ? (total ? 'The scheduler is about to propose a first time.' : 'There is no time to propose.')
      : last && run.slot !== null ? `Agreed in round ${step}: ${C.label(r.slot)}`
      : last ? `No agreement after ${step} rounds` : `Round ${step} of up to ${ROUNDS}: how about ${C.label(r.slot)}?`;
    $('replies').innerHTML = !r ? '' : r.replies.map((x, i) => {
      const p = people[i];
      return `<li><b>${esc(p.name)}</b>${p.optional ? ' (optional)' : ''}: <b class="${x.answer === 'yes' ? '' : 'no'}">${x.answer === 'yes' ? 'Yes' : x.answer === "can't" ? "Can't" : 'Rather not'}</b>${x.suggest != null ? `, ${when(x.suggest, p)} is better` : ''}</li>`;
    }).join('');
    if (!last || !total) { $('outcome').innerHTML = ''; return; }
    let html;
    if (run.slot === null) html = best.slot === null ? '<p>No time that week works for everyone needed, even with every calendar open.</p>'
      : `<p>There was a time that worked: ${C.label(best.slot)}. The agents missed it.</p>`;
    else {
      const cost = C.groupCost(people, table, run.slot), avg = x => Math.round(x / people.length);
      html = `<h3 style="margin-top:12px">Trouble for each person</h3>` + people.map((p, i) => {
        const t = C.trouble(p, run.slot, state.len), out = t.cost === Infinity;
        return `<div style="margin-top:12px"><b>${esc(p.name)}: ${out ? 'will miss it' : Math.round(t.cost)}</b> <span class="soft">${esc(out ? t.why[0] : t.why.join(', '))}</span><div class="track"><i style="width:${out ? 0 : t.cost}%"></i></div>${out ? '' : t.moves.map(m => `<p class="small">${esc(m.title)} moves to ${when(m.to, p)}</p>`).join('')}</div>`;
      }).join('') + `<p style="margin-top:16px">${best.cost >= cost - 1e-9 ? '<b>No other time would have been less trouble</b>, even with every calendar open.'
        : `Average trouble is <b>${avg(cost)}</b>. With every calendar open, ${C.label(best.slot)} would have been <b>${avg(best.cost)}</b>.`}</p>`;
    }
    $('outcome').innerHTML = html;
  }

  function drawForm() {
    const p = state.people[state.view];
    $('form').hidden = !p;
    if (!p) return;
    const hours = (id, now, a, b) => `<select id="${id}">${Array.from({ length: b - a + 1 }, (_, k) => a + k).map(h => `<option value="${h}"${h === now ? ' selected' : ''}>${h === 48 ? 'midnight' : C.clock(h)}</option>`).join('')}</select>`;
    const tick = (id, on, text) => `<label><input type="checkbox" id="${id}"${on ? ' checked' : ''}>${text}</label>`;
    $('form').innerHTML = `<h3>What ${esc(p.name)} wants</h3><div class="fields">
      <label>Starts work${hours('from', p.from, 10, 28)}</label><label>Finishes work${hours('to', p.to, 24, 48)}</label>
      <label>Likes meetings in the<select id="half">${[['', 'No preference'], ['morning', 'Morning'], ['afternoon', 'Afternoon']].map(([v, t]) => `<option value="${v}"${v === (p.prefs.half ?? '') ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <fieldset style="margin-top:14px"><legend>Would rather avoid</legend><div class="checks">${C.DAYS.map((d, i) => tick('day' + i, p.prefs.avoid.includes(i), d)).join('')}</div></fieldset>
      <div class="checks">${tick('lunch', p.prefs.lunch, 'Keep lunch free')}${tick('gaps', p.prefs.gaps, 'Leave gaps between meetings')}${tick('optional', p.optional, 'Attendance is optional')}</div>
      ${ask ? `<label style="margin-top:12px">Or say it in plain words<textarea id="words" placeholder="No good before 10, and keep Fridays clear"></textarea></label><div class="row" style="margin-top:8px;align-items:center"><button id="read">Ask Claude to fill this in</button><span id="readNote" class="small" role="status"></span></div>` : ''}`;
    const on = (id, set) => { $(id).onchange = e => { set(e.target.type === 'checkbox' ? e.target.checked : e.target.value); work(true); $(id).focus(); }; };
    on('from', v => { p.from = Number(v); if (p.to < p.from + 2) p.to = Math.min(48, p.from + 2); });
    on('to', v => { p.to = Number(v); if (p.from > p.to - 2) p.from = p.to - 2; });
    on('half', v => { p.prefs.half = v || null; });
    C.DAYS.forEach((_, i) => on('day' + i, v => { p.prefs.avoid = v ? [...p.prefs.avoid, i].sort() : p.prefs.avoid.filter(d => d !== i); }));
    on('lunch', v => { p.prefs.lunch = v; }); on('gaps', v => { p.prefs.gaps = v; }); on('optional', v => { p.optional = v; });
    if (ask) $('read').onclick = async () => {
      const words = $('words').value.trim();
      if (!words) { $('readNote').textContent = 'Write a sentence first.'; return; }
      $('read').disabled = true; $('readNote').textContent = 'Reading…';
      try {
        const r = await Reader.read(words, ask);
        if (r.from !== null) p.from = r.from;
        if (r.to !== null) p.to = r.to;
        if (p.to < p.from + 2) p.to = Math.min(48, p.from + 2);
        p.prefs = { half: r.half, avoid: r.avoid, lunch: r.lunch, gaps: r.gaps };
        if (state.people[state.view] === p) { work(true); $('words').value = words; $('readNote').textContent = 'Filled in. Check it, and change anything it got wrong.'; }
      } catch (e) {
        if (!$('read')) return;
        $('read').disabled = false;
        $('readNote').textContent = e.code === 'not_granted' ? 'Claude is not allowed on this page, so use the boxes above.' : 'That did not work. Try other words, or use the boxes above.';
      }
    };
  }

  // ---------- Controls ----------
  const go = n => { state.step = Math.max(0, Math.min(run.log.length, n)); drawWeek(); drawSide(); };
  function stop() { clearInterval(timer); timer = null; }
  $('back').onclick = () => { stop(); go(state.step - 1); };
  $('next').onclick = () => { stop(); go(state.step + 1); };
  $('step').oninput = e => { stop(); go(Number(e.target.value)); };
  $('play').onclick = () => {
    if (timer) { stop(); drawSide(); return; }
    if (state.step >= run.log.length) state.step = 0;
    timer = setInterval(() => { if (state.step + 1 >= run.log.length) stop(); go(state.step + 1); }, 1300);
    go(state.step + 1);
    if (state.step >= run.log.length) { stop(); drawSide(); }
  };
  $('group').onchange = e => { state.group = Number(e.target.value); load(); };
  $('len').onchange = e => { state.len = Number(e.target.value); work(); };
  $('shuffle').onclick = () => { state.group = Groups.length; state.seed++; load(); };
  $('reset').onclick = () => load(true);

  // ---------- Results ----------
  {
    const pct = x => Math.round(x * 100) + '%';
    const ways = [['agents', 'Agents'], ['poll', 'Polls'], ['noLearning', 'No learning'], ['firstGap', 'First shared gap']];
    const [half, busy, packed] = Results.levels;
    $('finding').textContent = `In busy weeks, agents found a time for ${pct(busy.ways.agents.found)} of groups, and polls for ${pct(busy.ways.poll.found)}`;
    $('levels').innerHTML = [half, busy, packed].map(l => `<div><h3>${l.name}: ${pct(l.busy)} of the week booked</h3>`
      + ways.map(([k, t]) => `<div class="bar${k === 'agents' ? ' hit' : ''}"><span>${t}</span><div><i style="width:${l.ways[k].found * 78}%"></i><b>${pct(l.ways[k].found)}</b></div></div>`).join('') + '</div>').join('');
    $('costs').innerHTML = '<tr><th>Method</th><th>Rounds</th><th>Trouble per person</th><th>Week revealed</th></tr>'
      + ways.map(([k, t]) => `<tr><td>${t}</td><td>${busy.ways[k].rounds.toFixed(1)}</td><td>${busy.ways[k].cost.toFixed(0)}</td><td>${pct(busy.ways[k].shown)}</td></tr>`).join('');
    $('reading').textContent = `Polls send five times at once, up to four times, and people tick anything they could make. Polls are far quicker and reveal less. Where both found a time in busy weeks, the agents' time was less trouble: ${busy.paired.poll.agents.toFixed(0)} per person against ${busy.paired.poll.other.toFixed(0)}, when the best possible was ${busy.paired.poll.best.toFixed(0)}. The first shared gap looks easy on trouble because it only succeeds with the easiest groups. It opens every calendar and treats every event as fixed. Each level used ${Results.groups.toLocaleString('en')} new random groups.`;
    $('models').innerHTML = Reading.map(m => `<div class="bar hit"><span>${esc(({ 'qwen2.5-1.5b-instruct-q8_0': '1.5 billion', 'qwen2.5-3b-instruct-q4_k_m': '3 billion' })[m.name] ?? m.name)}</span><div><i style="width:${m.right / 40 * 78}%"></i><b>${m.right}</b></div></div>`).join('');
  }

  // ---------- Start ----------
  window.claude?.hot?.snapshot?.(() => state);
  const start = saved => {
    if (saved?.people) { state = saved; const step = state.step; work(true); go(step); } else load();
  };
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
  window.claude?.use?.('sample').then(sample => {
    if (!sample) return;
    ask = async text => (await sample(text)).text;
    drawForm();
  });
}

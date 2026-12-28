{
const $ = (s, el = document) => el.querySelector(s), app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const { STYLES, NAMES, BELIEFS } = Study, ITEMS = DATA.items, byId = new Map([...ITEMS, ...DATA.extra].map(i => [i.id, i]));
const memory = {};
const store = {
  get(k, or) { try { return JSON.parse(localStorage.getItem('tcs-' + k)) ?? memory[k] ?? or; } catch { return memory[k] ?? or; } },
  set(k, v) { memory[k] = v; try { v === null ? localStorage.removeItem('tcs-' + k) : localStorage.setItem('tcs-' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
const show = html => { app.innerHTML = html; scrollTo(0, 0); const h = $('h1,h2', app); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
const pic = (id, alt) => `<img src="photos/${id}.jpg" alt="${esc(alt)}">`;
const now = () => performance.now();
const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
async function copy(text, btn) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { btn.textContent = 'Copy failed. Select the text and copy it.'; }
  setTimeout(() => { btn.textContent = old; }, 2500);
}
function save(text, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const framed = (() => { try { return window.top !== window; } catch { return true; } })();

// ---- The study ----
const EXPLAIN = {
  none: 'The AI gives its answer and nothing else.',
  percent: 'The AI gives its answer and a percentage. At 70% sure, it is right about 70% of the time.',
  words: 'The AI gives its answer and says how sure it is in words, from “Not sure” to “Very sure”.',
  dots: 'The AI gives its answer and twenty dots. Fourteen filled dots means it is right about 14 times in 20 when it is this sure.',
};
function display(style, name, conf) {
  const say = `<small>The AI says</small><b class="say">${esc(name)}</b>`, n = Math.round(conf * 20);
  if (style === 'percent') return `${say}<div>${Math.round(conf * 100)}% sure</div>`;
  if (style === 'words') return `${say}<div>${Study.wording(conf)}</div>`;
  if (style === 'dots') return `${say}<div class="dots" aria-hidden="true">${Array.from({ length: 20 }, (_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</div><div>Right about ${n} times in 20 when it is this sure</div>`;
  return say;
}

let run = null; // {id, place, test, seed, steps, at, trials, checks, blocks, favourite}
function begin(test) {
  const m = /^#p(\d{1,4})$/.exec(location.hash), next = store.get('next', Math.floor(Math.random() * 16));
  const place = m ? Number(m[1]) % 16 : next % 16;
  run = { id: newId(), place, test, seed: crypto.getRandomValues(new Uint32Array(1))[0], at: 0, trials: [], checks: [], blocks: [], favourite: '' };
  go();
}
function stepsOf(r) {
  const steps = [{ kind: 'practice', id: 'x1' }, { kind: 'practice', id: 'x2' }];
  Study.plan(r.place, ITEMS, r.seed).forEach((b, n) => {
    steps.push({ kind: 'explain', style: b.style, n });
    b.items.forEach((it, i) => {
      if (i === 5 && n % 2 === 1) steps.push({ kind: 'check', id: n === 1 ? 'c1' : 'c2' });
      steps.push({ kind: 'trial', style: b.style, ...it });
    });
    steps.push({ kind: 'rate', style: b.style });
  });
  return [...steps, { kind: 'favourite' }, { kind: 'end' }];
}
function advance() { run.at++; if (!run.test) store.set('current', run); go(); }
const frame = (inner) => { const s = stepsOf(run); return `${run.test ? '<div class="fake">Test run. Nothing is saved.</div>' : ''}<div id="bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(run.at / (s.length - 1) * 100)}"><i style="width:${run.at / (s.length - 1) * 100}%"></i></div><div class="band">${inner}</div>`; };
function go() {
  const step = stepsOf(run)[run.at];
  ({ practice: photo, trial: photo, check: photo, explain, rate, favourite, end })[step.kind](step);
}
function photo(step) {
  const it = byId.get(step.id), sides = step.flip ? [1, 0] : [0, 1], name = i => DATA.birds[it.birds[i]];
  show(frame(`<div class="trial"><div>${pic(it.id, step.kind === 'check' ? 'The bird to name' : 'A blurred photo of a bird')}</div><div>
    <h2>${step.kind === 'practice' ? 'Practice: which' : 'Which'} bird is this?</h2>
    <div class="pair">${sides.map(i => `<button class="bird" data-i="${i}">${pic(it.birds[i] + '-1', '')}${esc(name(i))}</button>`).join('')}</div>
    <div id="after" aria-live="polite"></div></div></div>`));
  let t0 = now(); const img = $('.trial img'); if (!img.complete) img.onload = () => { t0 = now(); };
  const birds = [...app.querySelectorAll('.bird')], after = $('#after');
  birds.forEach(b => b.onclick = () => {
    const first = +b.dataset.i, ms1 = now() - t0; b.classList.add('on'); birds.forEach(x => { x.disabled = true; });
    if (step.kind === 'check') { run.checks.push(first === it.truth); return advance(); }
    after.innerHTML = `<div id="ai">${display(step.style || 'none', name(it.ai), it.conf)}</div><div class="row"><button id="keep">Keep ${esc(name(first))}</button><button id="swap">Change to ${esc(name(1 - first))}</button></div>`;
    after.scrollIntoView({ block: 'nearest' });
    const t1 = now();
    const decide = final => {
      const ms2 = now() - t1; birds.forEach(x => x.classList.toggle('on', +x.dataset.i === final));
      $('.row', after).outerHTML = `<h3 style="margin-top:20px" id="ask">How likely is the AI to be right about this photo?</h3><div class="nums" role="group" aria-labelledby="ask">${BELIEFS.map(v => `<button data-v="${v}">${v}%</button>`).join('')}</div>`;
      $('.nums').scrollIntoView({ block: 'nearest' });
      app.querySelectorAll('.nums button').forEach(q => q.onclick = () => {
        if (step.kind === 'practice') {
          $('.nums').outerHTML = `<p>It was a ${esc(name(it.truth))}. After practice you won’t see the right answer until the end.</p><button class="main" id="next">${step.id === 'x1' ? 'Next practice photo' : 'Start'}</button>`;
          $('#ask').remove(); $('#next').onclick = advance; $('#next').scrollIntoView({ block: 'nearest' }); return;
        }
        run.trials.push({ item: it.id, style: step.style, first, final, belief: +q.dataset.v, ms1: Math.round(ms1), ms2: Math.round(ms2) }); advance();
      });
    };
    $('#keep').onclick = () => decide(first); $('#swap').onclick = () => decide(1 - first);
  });
}
function explain(s) {
  show(frame(`<div class="card"><h2>Part ${s.n + 1} of 4</h2><p>${EXPLAIN[s.style]}</p><p>There are ten photos in this part.</p><button class="main" id="next">Continue</button></div>`));
  $('#next').onclick = advance;
}
function rate(s) {
  show(frame(`<div class="card"><h2>About the last part</h2><p id="q">“I could tell when to trust the AI and when not to.”</p><div class="nums seven" role="group" aria-labelledby="q">${[1, 2, 3, 4, 5, 6, 7].map(v => `<button data-v="${v}">${v}</button>`).join('')}</div><small>1 is strongly disagree, 7 is strongly agree.</small></div>`));
  app.querySelectorAll('.nums button').forEach(b => b.onclick = () => { run.blocks.push({ style: s.style, tell: +b.dataset.v }); advance(); });
}
function favourite() {
  const order = Study.plan(run.place, ITEMS, run.seed).map(b => b.style);
  show(frame(`<div class="card"><h2>Which one would you want an AI to use?</h2><div class="opts">${order.map(k => `<button data-k="${k}">${display(k, 'Kea', 0.7)}</button>`).join('')}</div></div>`));
  app.querySelectorAll('.opts button').forEach(b => b.onclick = () => { run.favourite = b.dataset.k; advance(); });
}
function end() {
  const { id, place, trials, checks, blocks, favourite, test } = run;
  const result = { study: 'trust-calibration', v: 1, id, synthetic: false, day: today(), place, trials, checks, blocks, favourite };
  const right = f => trials.filter(t => t[f] === byId.get(t.item).truth).length;
  let kept = true;
  if (!test) {
    const all = store.get('sessions', []);
    if (!all.some(s => s.id === id)) { kept = store.set('sessions', [...all, result]); store.set('next', place + 1); }
  }
  const text = JSON.stringify(result);
  show(frame(`<div class="card"><h2>Thank you, that’s all 40</h2>
    <p>On your own you named ${right('first')} of 40 birds. After seeing the AI’s answers you had ${right('final')}. The AI alone got ${ITEMS.filter(i => i.ai === i.truth).length}.</p>
    <p>The study compares four ways an AI can show how sure it is. We want to know which one helps people follow it when it is right and ignore it when it is wrong. The AI’s answers and its confidence were real.</p>
    ${test ? '<p><strong>This was a test run, so nothing was saved.</strong></p>' : `<h3 style="margin-top:28px">Your result</h3><p>${kept ? 'It is saved in this browser. ' : 'This browser would not save it, so please copy it now. '}If you did the study on your own device, send this text to the person who asked you. It holds your answers, timings and today’s date, and nothing that names you.</p><textarea readonly id="code" aria-label="Your result">${esc(text)}</textarea><div class="row"><button class="main" id="copy">Copy my result</button><button id="drop">Delete my result</button></div>`}
    <div class="row"><button id="done">${test ? 'Back to results' : 'Finish'}</button></div></div>`));
  if (!test) {
    $('#copy').onclick = e => copy(text, e.target);
    $('#drop').onclick = () => { store.set('sessions', store.get('sessions', []).filter(s => s.id !== id)); store.set('current', null); run = null; show('<div class="band"><div class="card"><h2>Your result is deleted</h2><p>Thank you for your time.</p></div></div>'); };
  }
  $('#done').onclick = () => { store.set('current', null); run = null; if (!test) intro(); else if (location.hash === '#results') results(); else location.hash = '#results'; };
}

function intro() {
  const waiting = store.get('current', null);
  show(`<div class="hero"><div><h1>Can you name a blurry bird?</h1>
    <p>You’ll see 40 blurred photos of birds found in New Zealand. For each one, pick between two birds, see what an AI thinks, then keep or change your answer.</p>
    <p>It takes about 10 minutes. You don’t need to know birds, but you do need to be able to see the photos. The AI gets some of them wrong.</p>
    <label class="tick"><input type="checkbox" id="ok"><span>I am 18 or older and I agree to take part.</span></label>
    <button id="start" disabled>Start</button>${waiting ? ' <button id="resume">Carry on where I stopped</button>' : ''}</div>${pic('hero', 'A blurred photo of a blue and green bird')}</div>
    <div class="band"><div class="in"><h2>Before you agree</h2><div class="cols">
    <div><h3>What is kept</h3><p>Your answers, how long each took, and the date. No name, email or location is asked for.</p></div>
    <div><h3>Where it goes</h3><p>It stays in this browser. It reaches the person running the study only if you use their device or send it to them.</p></div>
    <div><h3>You can stop</h3><p>Close the page at any time. At the end you can delete your result. Ask any questions before you start.</p></div></div>
    <p style="margin-top:36px"><a href="#results">For the person running the study</a></p></div></div>`);
  $('#ok').onchange = e => { $('#start').disabled = !e.target.checked; };
  $('#start').onclick = () => begin(false);
  if (waiting) $('#resume').onclick = () => { run = waiting; go(); };
}

// ---- Results ----
let fake = false, early = false, note = '';
const pct = x => Number.isFinite(x) ? Math.round(x * 100) + '%' : 'no data';
const pts = x => (x > 0 ? '+' : '') + Math.round(x * 100);
function plot(c) {
  const X = v => 34 + (v - 0.5) / 0.5 * 176, Y = v => 190 - (v - 0.3) / 0.7 * 170;
  const line = c && c.curve.map((p, i) => `${i ? 'L' : 'M'}${X(p.level).toFixed(1)} ${Y(Math.max(0.3, p.belief)).toFixed(1)}`).join('');
  return `<svg viewBox="0 0 220 226" role="img" aria-label="${c ? c.curve.map(p => `AI right ${pct(p.level)}, people said ${pct(p.belief)}`).join('; ') : 'No data yet'}">
    ${[0.4, 0.6, 0.8, 1].map(v => `<line x1="34" x2="210" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="0" y="${Y(v) + 4}">${v * 100}</text>`).join('')}
    ${[0.5, 0.75, 1].map(v => `<text x="${X(v)}" y="210" text-anchor="${v === 1 ? 'end' : 'middle'}">${v * 100}%</text>`).join('')}
    <path d="M${X(0.5)} ${Y(0.5)}L${X(1)} ${Y(1)}" stroke="var(--soft)" stroke-dasharray="4 5" stroke-width="2"/>
    ${c ? `<path d="${line}" fill="none" stroke="var(--act)" stroke-width="3"/>${c.curve.map(p => `<circle cx="${X(p.level)}" cy="${Y(Math.max(0.3, p.belief))}" r="5" fill="var(--act)"/>`).join('')}` : `<text x="122" y="170" text-anchor="middle">No one yet</text>`}</svg>`;
}
function results() {
  run = null;
  const real = store.get('sessions', []), sessions = fake ? Sim.people(Analysis.NEEDED + 2, ITEMS) : real;
  const r = Analysis.analyse(sessions, ITEMS, { early }), by = Object.fromEntries(r.styles.map(s => [s.style, s])), any = r.used > 0;
  const verdict = c => c.pAdjusted < 0.05 ? (c.diff > 0 ? 'Trust followed the AI’s confidence more closely' : 'Trust followed the AI’s confidence less closely') : 'No clear difference';
  show(`${fake ? '<div class="fake">Made-up people. These numbers are not results. They come from assumptions in sim.js and only show what the report looks like.</div>' : ''}
  <div class="band"><div class="in"><h1>Which confidence display helps people trust an AI the right amount?</h1>
    <div class="count" style="margin-top:28px"><b>${r.used}</b><span>${fake ? 'made-up people in this preview' : `real ${r.used === 1 ? 'person' : 'people'} so far, of ${r.needed} planned${any ? '' : '. There are no results yet.'}`}</span></div>
    ${r.dropped.length ? `<p>${r.dropped.length} left out: ${esc([...new Set(r.dropped.map(d => d.why))].join('; '))}.</p>` : ''}
    <div class="row"><button class="main" id="try">Try the study yourself</button><button id="fake">${fake ? 'Remove the made-up people' : 'Preview with made-up people'}</button><a class="btn" href="#study">Open the participant page</a></div></div></div>
  <div class="band field"><div class="in"><h2>Trust against how often the AI is right</h2><p>Across: how often the AI is right at that level of confidence. Up: how likely people thought it was to be right. On the dashed line, trust is just right. Above it is too much trust.</p>
    <div class="plots">${STYLES.map(k => `<div><h3>${NAMES[k]}</h3>${plot(by[k])}</div>`).join('')}</div></div></div>
  <div class="band"><div class="in"><h2>Main measure: did people lean on the AI more when it was surer?</h2>
    <p>How much more often people’s final answer matched the AI on its surest photos (80% and up) than on its least sure (under 70%), in percentage points.</p>
    ${any ? `<div class="gaps">${r.styles.map(s => `<div><span>${NAMES[s.style]}</span><i style="width:${Math.max(0, Math.min(100, s.gap * 100))}%"></i><b>${pts(s.gap)}</b></div>`).join('')}</div>` : '<p><strong>No one has taken part yet.</strong></p>'}
    ${r.comparisons ? `<h3 style="margin-top:32px">Compared with the answer alone</h3>${r.enough ? '' : '<p><strong>Early look. Stopping or changing the study because of these numbers makes a false win more likely.</strong></p>'}<table class="stack"><thead><tr><th>Display</th><th>Difference in points</th><th>95% range</th><th>Adjusted p</th><th>Reading</th></tr></thead><tbody>${r.comparisons.map(c => `<tr><td data-l="Display">${NAMES[c.style]}</td><td data-l="Difference in points">${pts(c.diff)}</td><td data-l="95% range">${pts(c.range[0])} to ${pts(c.range[1])}</td><td data-l="Adjusted p">${c.pAdjusted < 0.001 ? 'under 0.001' : c.pAdjusted.toFixed(3)}</td><td data-l="Reading">${verdict(c)}</td></tr>`).join('')}</tbody></table>`
    : any ? `<p>The comparison between displays opens at ${r.needed} people, so that an early lucky streak isn’t taken for a result.</p>${r.used >= 8 ? '<button id="early">Look early anyway</button>' : ''}` : ''}
    ${any ? `<h3 style="margin-top:36px">Other measures</h3><p>These describe what happened. They are not tested for significance.</p><table class="stack"><thead><tr><th>Measure</th>${STYLES.map(k => `<th>${NAMES[k]}</th>`).join('')}</tr></thead><tbody>${[
      ['Dropped a right answer when the AI was wrong', s => pct(s.wrongTaken.value) + (s.wrongTaken.n ? ` of ${s.wrongTaken.n}` : '')],
      ['Took the AI’s right answer when they were wrong', s => pct(s.rightTaken.value) + (s.rightTaken.n ? ` of ${s.rightTaken.n}` : '')],
      ['Birds named right alone', s => pct(s.alone)], ['Birds named right with the AI', s => pct(s.withAI)],
      ['Average miss between trust and the AI’s confidence', s => Math.round(s.off * 100) + ' points'],
      ['“I could tell when to trust it”, 1 to 7', s => s.tell.toFixed(1)], ['Seconds to decide after the AI', s => s.seconds.toFixed(1)], ['Picked as favourite', s => s.favourite],
    ].map(([n, f]) => `<tr><td><strong>${n}</strong></td>${STYLES.map(k => `<td data-l="${NAMES[k]}">${f(by[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
  </div></div>
  <div class="band field"><div class="in"><h2>Collect people’s results</h2>
    <p>On one device, open the participant page and pass it around. Each finished person is added here. For people on their own devices, send link endings #p0, #p1, #p2 and so on, one each, which keeps the design balanced. Ask them to send back the text from their last screen.</p>
    <p class="soft">For coursework, published research or a workplace, get your organisation’s ethics approval first.</p>
    <label for="paste"><strong>Paste one or more results</strong></label><textarea id="paste"></textarea>
    <div class="row"><button class="main" id="add">Add pasted results</button><label class="btn" tabindex="0" for="files">Add result files</label><input type="file" id="files" multiple accept=".json,.txt" hidden></div>
    <p role="status" id="note">${esc(note)}</p>
    ${real.length ? `<div class="row"><button id="json">Copy all results</button><button id="csv">Copy as a spreadsheet (CSV)</button>${framed ? '' : '<button id="file">Save all results</button>'}<button id="wipe">Delete all results</button></div>` : ''}
  </div></div>
  <div class="band"><div class="in"><h2>How it works</h2><div class="cols">
    <div><h3>The AI is real</h3><p>A small image model compared each blurred photo with clear ones. On ${DATA.calibration.questions} held-back questions its confidence was honest: ${DATA.calibration.table.map(t => `${pct(t.said)} sure, right ${pct(t.right)}`).join('; ')}.</p></div>
    <div><h3>Everyone sees all four</h3><p>Each person gets ten photos per display. Order and photos rotate over 16 patterns. The AI is right on 30 of the 40, picked so that its hit rate matches its confidence.</p></div>
    <div><h3>What it can’t show</h3><p>With 48 people it reliably catches only big differences, about 18 points or more. It covers one low-stakes photo task, not medical or money decisions. Copying the shown number makes the trust chart look good, so the main measure is what people did.</p></div></div>
    <h3 style="margin-top:32px">Studies behind the design</h3>
    <p><a href="https://arxiv.org/abs/2001.02114">Zhang and others, 2020</a>, 72 people: showing confidence helped people match their trust to the AI, but did not make their decisions more accurate. <a href="https://arxiv.org/pdf/2401.05612">Cao and others</a>, 50 people: only “times out of 100” made switching follow the AI’s confidence. <a href="https://ar5iv.labs.arxiv.org/html/2405.00623">Kim and others, 2024</a>, 404 people: “I’m not sure, but…” cut agreement with the AI from 81% to 75% and raised accuracy.</p>
    <details><summary>Photo credits</summary><p>From iNaturalist, by the people below, under the licence shown. All were cropped, and the study photos were blurred.</p><small>${DATA.credits.map(c => `<a href="${esc(c[3])}">${esc(c[1])}</a> (${esc(c[2])})`).join(', ')}</small></details></div></div>`);
  $('#try').onclick = () => begin(true);
  $('#fake').onclick = () => { fake = !fake; early = false; results(); };
  if ($('#early')) $('#early').onclick = () => { early = true; results(); };
  $('#add').onclick = () => add($('#paste').value);
  $('label[for=files]').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#files').click(); } };
  $('#files').onchange = async e => add((await Promise.all([...e.target.files].map(f => f.text()))).join('\n'));
  if (real.length) {
    $('#json').onclick = e => copy(JSON.stringify(real), e.target); $('#csv').onclick = e => copy(Analysis.csv(real, ITEMS), e.target);
    if ($('#file')) $('#file').onclick = () => save(JSON.stringify(real), 'trust-study-results.json');
    $('#wipe').onclick = e => { if (e.target.dataset.sure) { store.set('sessions', []); note = 'All results deleted.'; results(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Press again to delete them for good'; } };
  }
}
function add(text) {
  let found = [], bad = 0;
  try { found = [JSON.parse(text)].flat(); } catch { for (const l of text.split('\n').filter(l => l.trim())) { try { found.push(...[JSON.parse(l)].flat()); } catch { bad++; } } }
  const have = store.get('sessions', []), ids = new Set(have.map(s => s.id)), why = [];
  let n = 0;
  for (const s of found) {
    const p = Study.problem(s, ITEMS) || (s.synthetic ? 'is made up' : ids.has(s.id) ? 'is already here' : '');
    if (p) why.push(p); else { have.push(s); ids.add(s.id); n++; }
  }
  if (bad) why.push(`${bad} ${bad === 1 ? 'line' : 'lines'} could not be read`);
  store.set('sessions', have); fake = false;
  note = `${n} added.${why.length ? ' Not added: ' + [...new Set(why)].join('; ') + '.' : ''}`; results(); $('#note').scrollIntoView({ block: 'center' });
}

function route() { if (location.hash === '#results') results(); else if (!run) intro(); }
addEventListener('hashchange', route); route();
}
